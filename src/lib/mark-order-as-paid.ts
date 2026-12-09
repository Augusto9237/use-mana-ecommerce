import { and, eq, or, sql } from "drizzle-orm";

import { db } from "@/db";
import {
  cartItemTable,
  cartTable,
  notificationTable,
  orderItemTable,
  type OrderStockShortfallItem,
  orderTable,
  productVariantTable,
} from "@/db/schema";

export type MarkOrderAsPaidResult = {
  alreadyPaid: boolean;
  /** Unidades que não tinham estoque no momento do pagamento (o pedido continua pago). */
  stockShortfall: number;
  /** Status do pedido ANTES desta confirmação (útil para detectar pagamento tardio de pedido cancelado/expirado). */
  previousStatus: "pending" | "paid" | "canceled";
};

/**
 * Confirma o pagamento de um pedido de forma idempotente: marca como pago, baixa o estoque
 * do tamanho comprado e remove do carrinho apenas o que foi comprado. Tudo numa transação.
 * Pagamentos aprovados após o cancelamento também exigem revisão manual no admin.
 * Usada pelo webhook, pela varredura de pedidos expirados e pela ação administrativa.
 */
export async function markOrderAsPaid(
  orderId: string,
  paymentId: number | string,
): Promise<MarkOrderAsPaidResult> {
  return db.transaction(async (tx) => {
    const [existingOrder] = await tx
      .select({
        id: orderTable.id,
        status: orderTable.status,
        userId: orderTable.userId,
        recipientName: orderTable.recipientName,
        totalPriceInCents: orderTable.totalPriceInCents,
      })
      .from(orderTable)
      .where(eq(orderTable.id, orderId))
      .for("update");

    if (!existingOrder) {
      // The order was found right before this transaction; if it vanished, fail so Mercado Pago retries.
      throw new Error(`Cannot mark order ${orderId} as paid: order not found.`);
    }

    if (existingOrder.status === "paid") {
      console.log(`Order ${orderId} already marked as paid; skipping duplicate processing.`);
      return { alreadyPaid: true, stockShortfall: 0, previousStatus: existingOrder.status };
    }

    await tx
      .update(orderTable)
      .set({
        status: "paid",
        paymentId: String(paymentId),
        ...(existingOrder.status === "canceled"
          ? { paymentReviewStatus: "pending_review" as const }
          : {}),
      })
      .where(eq(orderTable.id, orderId));

    const items = await tx
      .select({
        productVariantId: orderItemTable.productVariantId,
        size: orderItemTable.size,
        quantity: orderItemTable.quantity,
      })
      .from(orderItemTable)
      .where(eq(orderItemTable.orderId, orderId));

    // Lock variants in a stable order so concurrent payments cannot deadlock.
    const quantityByVariantAndSize = new Map<string, Map<string, number>>();
    const stockShortfallItems: OrderStockShortfallItem[] = [];
    let stockShortfall = 0;

    for (const item of items) {
      if (!item.size) {
        stockShortfall += item.quantity;
        stockShortfallItems.push({
          productVariantId: item.productVariantId,
          size: null,
          quantity: item.quantity,
        });
        continue;
      }

      const quantityBySize =
        quantityByVariantAndSize.get(item.productVariantId) ?? new Map();
      quantityBySize.set(
        item.size,
        (quantityBySize.get(item.size) ?? 0) + item.quantity,
      );
      quantityByVariantAndSize.set(item.productVariantId, quantityBySize);
    }
    const variantIds = [
      ...new Set(items.map((item) => item.productVariantId)),
    ].sort();

    for (const variantId of variantIds) {
      const [variant] = await tx
        .select({ sizeInStock: productVariantTable.sizeInStock })
        .from(productVariantTable)
        .where(eq(productVariantTable.id, variantId))
        .for("update");

      if (!variant) {
        throw new Error(
          `Product variant ${variantId} not found for order ${orderId}.`,
        );
      }

      const quantityBySize =
        quantityByVariantAndSize.get(variantId) ?? new Map<string, number>();
      const sizeInStock = variant.sizeInStock.map((stockItem) => {
        const quantityToSubtract = quantityBySize.get(stockItem.size);
        if (quantityToSubtract === undefined) return stockItem;

        const quantitySubtracted = Math.min(
          stockItem.stock,
          quantityToSubtract,
        );
        quantityBySize.delete(stockItem.size);
        stockShortfall += quantityToSubtract - quantitySubtracted;
        if (quantityToSubtract > quantitySubtracted) {
          stockShortfallItems.push({
            productVariantId: variantId,
            size: stockItem.size,
            quantity: quantityToSubtract - quantitySubtracted,
          });
        }

        return {
          ...stockItem,
          stock: stockItem.stock - quantitySubtracted,
        };
      });

      // Unknown sizes (including legacy order items without a saved size) are never
      // deducted from another size; report them for manual review instead.
      for (const [size, quantity] of quantityBySize) {
        stockShortfall += quantity;
        stockShortfallItems.push({
          productVariantId: variantId,
          size,
          quantity,
        });
      }

      await tx
        .update(productVariantTable)
        .set({ sizeInStock })
        .where(eq(productVariantTable.id, variantId));
    }

    await tx
      .update(orderTable)
      .set({
        stockReviewStatus:
          stockShortfall > 0 ? "insufficient_stock" : "not_required",
        stockShortfall,
        stockShortfallItems,
      })
      .where(eq(orderTable.id, orderId));

    if (stockShortfall > 0) {
      const [notification] = await tx
        .insert(notificationTable)
        .values({
          type: "order.stock_shortfall",
          title: "Estoque insuficiente para pedido pago",
          message: `O pedido #${orderId.slice(0, 8)} precisa de ${stockShortfall} unidade(s) adicionais antes da expedição.`,
          data: {
            orderId,
            recipientName: existingOrder.recipientName,
            totalPriceInCents: existingOrder.totalPriceInCents,
          },
          eventKey: `order.stock_shortfall:${orderId}:${paymentId}`,
          targetRole: "admin",
          createdAt: sql`clock_timestamp()`,
        })
        .onConflictDoNothing({ target: notificationTable.eventKey })
        .returning({ id: notificationTable.id });

      if (notification) {
        await tx.execute(
          sql`select pg_notify('admin_notifications', ${notification.id})`,
        );
      }
    }

    const [cart] = await tx
      .select({ id: cartTable.id })
      .from(cartTable)
      .where(eq(cartTable.userId, existingOrder.userId))
      .for("update");

    if (cart) {
      // Remove only what was bought; items added to the cart after the order was created stay.
      const purchasedVariantSizes = items.filter(
        (item): item is (typeof items)[number] & { size: string } =>
          item.size !== null,
      );

      if (purchasedVariantSizes.length > 0) {
        await tx
          .delete(cartItemTable)
          .where(
            and(
              eq(cartItemTable.cartId, cart.id),
              or(
                ...purchasedVariantSizes.map((item) =>
                  and(
                    eq(cartItemTable.productVariantId, item.productVariantId),
                    eq(cartItemTable.size, item.size),
                  ),
                ),
              ),
            ),
          );
      }

      const [remainingItem] = await tx
        .select({ id: cartItemTable.id })
        .from(cartItemTable)
        .where(eq(cartItemTable.cartId, cart.id))
        .limit(1);

      if (!remainingItem) {
        await tx.delete(cartTable).where(eq(cartTable.id, cart.id));
      }
      console.log(
        `Cart cleared for user ${existingOrder.userId} after payment confirmation of order ${orderId}.`,
      );
    }

    if (existingOrder.status === "canceled") {
      const [notification] = await tx
        .insert(notificationTable)
        .values({
          type: "order.late_payment_review",
          title: "Pagamento aprovado após cancelamento",
          message: `O pedido #${orderId.slice(0, 8)} foi pago após o cancelamento. Decida entre liberar para expedição ou reembolsar.`,
          data: {
            orderId,
            recipientName: existingOrder.recipientName,
            totalPriceInCents: existingOrder.totalPriceInCents,
          },
          eventKey: `order.late_payment_review:${orderId}:${paymentId}`,
          targetRole: "admin",
          createdAt: sql`clock_timestamp()`,
        })
        .onConflictDoNothing({ target: notificationTable.eventKey })
        .returning({ id: notificationTable.id });

      if (notification) {
        await tx.execute(
          sql`select pg_notify('admin_notifications', ${notification.id})`,
        );
      }
    }

    return { alreadyPaid: false, stockShortfall, previousStatus: existingOrder.status };
  });
}