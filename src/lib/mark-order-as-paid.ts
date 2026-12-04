import { and, eq, or } from "drizzle-orm";

import { db } from "@/db";
import {
  cartItemTable,
  cartTable,
  orderItemTable,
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
 * Usada pelo webhook e pela varredura de pedidos expirados.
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
      .set({ status: "paid", paymentId: String(paymentId) })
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
    let stockShortfall = 0;

    for (const item of items) {
      if (!item.size) {
        stockShortfall += item.quantity;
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

        return {
          ...stockItem,
          stock: stockItem.stock - quantitySubtracted,
        };
      });

      // Unknown sizes (including legacy order items without a saved size) are never
      // deducted from another size; report them for manual review instead.
      for (const quantity of quantityBySize.values()) {
        stockShortfall += quantity;
      }

      await tx
        .update(productVariantTable)
        .set({ sizeInStock })
        .where(eq(productVariantTable.id, variantId));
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

    return { alreadyPaid: false, stockShortfall, previousStatus: existingOrder.status };
  });
}