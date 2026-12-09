"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/db";
import {
  orderTable,
  productVariantTable,
} from "@/db/schema";
import { requireAdmin } from "@/lib/admin-require";
import { getReservedQuantity } from "@/lib/pending-order-policy";

const stockShortfallItemsSchema = z.array(
  z.object({
    productVariantId: z.uuid(),
    size: z.string().min(1).nullable(),
    quantity: z.number().int().positive(),
  }),
);

export const approveLatePaymentForFulfillment = async (orderId: string) => {
  await requireAdmin();
  const parsedOrderId = z.uuid().parse(orderId);

  await db.transaction(async (tx) => {
    const [order] = await tx
      .select({
        id: orderTable.id,
        status: orderTable.status,
        paymentReviewStatus: orderTable.paymentReviewStatus,
        refundStatus: orderTable.refundStatus,
        stockReviewStatus: orderTable.stockReviewStatus,
        stockShortfall: orderTable.stockShortfall,
        stockShortfallItems: orderTable.stockShortfallItems,
      })
      .from(orderTable)
      .where(eq(orderTable.id, parsedOrderId))
      .for("update");

    if (!order) {
      throw new Error("Pedido não encontrado.");
    }

    const needsPaymentReview =
      order.paymentReviewStatus === "pending_review";
    const needsStockResolution =
      order.stockReviewStatus === "insufficient_stock";

    if (
      order.status !== "paid" ||
      (!needsPaymentReview && !needsStockResolution)
    ) {
      throw new Error("O pedido não está aguardando liberação.");
    }

    if (
      order.refundStatus === "processing" ||
      order.refundStatus === "unknown" ||
      order.refundStatus === "succeeded"
    ) {
      throw new Error(
        "Não é possível liberar o pedido enquanto o reembolso estiver em andamento, sem resultado confirmado ou concluído.",
      );
    }

    if (needsStockResolution) {
      const parsedShortfallItems = stockShortfallItemsSchema.safeParse(
        order.stockShortfallItems,
      );
      if (
        !parsedShortfallItems.success ||
        parsedShortfallItems.data.length === 0 ||
        parsedShortfallItems.data.reduce(
          (total, item) => total + item.quantity,
          0,
        ) !== order.stockShortfall
      ) {
        throw new Error(
          "Os detalhes da falta de estoque estão incompletos. Corrija o pedido antes de liberar a expedição.",
        );
      }

      const missingByVariant = new Map<string, Map<string, number>>();
      for (const item of parsedShortfallItems.data) {
        if (!item.size) {
          throw new Error(
            "Não é possível conferir automaticamente o tamanho de todos os itens em falta. Corrija os itens do pedido antes de liberar a expedição.",
          );
        }

        const quantityBySize =
          missingByVariant.get(item.productVariantId) ?? new Map<string, number>();
        quantityBySize.set(
          item.size,
          (quantityBySize.get(item.size) ?? 0) + item.quantity,
        );
        missingByVariant.set(item.productVariantId, quantityBySize);
      }

      const variantUpdates: Array<{
        id: string;
        sizeInStock: (typeof productVariantTable.$inferSelect)["sizeInStock"];
      }> = [];
      const variantIds = [...missingByVariant.keys()].sort();

      for (const variantId of variantIds) {
        const [variant] = await tx
          .select({
            sizeInStock: productVariantTable.sizeInStock,
          })
          .from(productVariantTable)
          .where(eq(productVariantTable.id, variantId))
          .for("update");

        if (!variant) {
          throw new Error(
            "Uma variante do pedido não existe mais. O estoque não foi alterado.",
          );
        }

        const missingBySize = missingByVariant.get(variantId);
        if (!missingBySize) {
          throw new Error(
            "Não foi possível carregar as quantidades de estoque em falta.",
          );
        }
        const updatedStock: typeof variant.sizeInStock = [];
        for (const stockItem of variant.sizeInStock) {
          const missingQuantity = missingBySize.get(stockItem.size);
          if (missingQuantity === undefined) {
            updatedStock.push(stockItem);
            continue;
          }

          const reservedQuantity = await getReservedQuantity(tx, {
            productVariantId: variantId,
            size: stockItem.size,
          });
          if (stockItem.stock - reservedQuantity < missingQuantity) {
            throw new Error(
              `Estoque disponível insuficiente para o tamanho ${stockItem.size}. Reponha ${missingQuantity} unidade(s) além das reservas atuais antes de liberar.`,
            );
          }

          missingBySize.delete(stockItem.size);
          updatedStock.push({
            ...stockItem,
            stock: stockItem.stock - missingQuantity,
          });
        }

        if (missingBySize.size > 0) {
          throw new Error(
            "Um dos tamanhos em falta não existe mais na variante. Corrija o estoque antes de liberar a expedição.",
          );
        }

        variantUpdates.push({ id: variantId, sizeInStock: updatedStock });
      }

      for (const variant of variantUpdates) {
        await tx
          .update(productVariantTable)
          .set({ sizeInStock: variant.sizeInStock })
          .where(eq(productVariantTable.id, variant.id));
      }
    }

    const [approvedOrder] = await tx
      .update(orderTable)
      .set({
        ...(needsPaymentReview
          ? { paymentReviewStatus: "approved_for_fulfillment" as const }
          : {}),
        ...(needsStockResolution
          ? {
              stockReviewStatus: "resolved" as const,
              stockShortfall: 0,
              stockShortfallItems: [],
            }
          : {}),
      })
      .where(
        and(
          eq(orderTable.id, parsedOrderId),
          eq(orderTable.status, "paid"),
        ),
      )
      .returning({ id: orderTable.id });

    if (!approvedOrder) {
      throw new Error(
        "O estado do pedido mudou. Atualize a página e tente novamente.",
      );
    }
  });

  revalidatePath("/admin/orders");
  revalidatePath("/admin/order");
  revalidatePath("/admin");
};
