"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/db";
import { orderTable } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-require";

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
      })
      .from(orderTable)
      .where(eq(orderTable.id, parsedOrderId))
      .for("update");

    if (!order) {
      throw new Error("Pedido não encontrado.");
    }

    if (
      order.status !== "paid" ||
      order.paymentReviewStatus !== "pending_review"
    ) {
      throw new Error("O pedido não está aguardando análise de pagamento.");
    }

    if (
      order.refundStatus === "processing" ||
      order.refundStatus === "succeeded"
    ) {
      throw new Error(
        "Não é possível liberar o pedido enquanto o reembolso estiver em andamento ou concluído.",
      );
    }

    const [approvedOrder] = await tx
      .update(orderTable)
      .set({ paymentReviewStatus: "approved_for_fulfillment" })
      .where(
        and(
          eq(orderTable.id, parsedOrderId),
          eq(orderTable.status, "paid"),
          eq(orderTable.paymentReviewStatus, "pending_review"),
        ),
      )
      .returning();

    if (!approvedOrder) {
      throw new Error(
        "O estado da análise mudou. Atualize a página e tente novamente.",
      );
    }

  });

  revalidatePath("/admin/orders");
  revalidatePath("/admin/order");
  revalidatePath("/admin");

};
