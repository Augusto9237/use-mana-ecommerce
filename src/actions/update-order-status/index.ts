"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { refundPayment } from "@/actions/refund-mercadopago";
import { db } from "@/db";
import { orderTable } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-require";
import { findPaymentsByExternalReference } from "@/lib/expire-pending-orders";
import { markOrderAsPaid } from "@/lib/mark-order-as-paid";
import { checkPaymentMatchesOrder } from "@/lib/payment-matching";

import { UpdateOrderStatusSchema, updateOrderStatusSchema } from "./schema";

const revalidateOrderPages = () => {
  revalidatePath("/admin/orders");
  revalidatePath("/admin/order");
  revalidatePath("/my-orders");
};

export const updateOrderStatus = async (data: UpdateOrderStatusSchema) => {
  await requireAdmin();
  updateOrderStatusSchema.parse(data);

  const existingOrder = await db.query.orderTable.findFirst({
    where: (order, { eq }) => eq(order.id, data.orderId),
  });

  if (!existingOrder) {
    throw new Error("Pedido não encontrado");
  }

  if (existingOrder.status === data.status) {
    return existingOrder;
  }

  if (data.status === "pending") {
    throw new Error("Não é permitido voltar um pedido para pendente.");
  }

  if (data.status === "paid") {
    const payments = await findPaymentsByExternalReference(data.orderId);
    const approvedPayment = payments.find(
      (payment) => payment.status === "approved",
    );

    if (!approvedPayment) {
      throw new Error(
        "Não foi encontrado um pagamento aprovado para este pedido.",
      );
    }

    const paymentMatch = checkPaymentMatchesOrder(
      approvedPayment,
      existingOrder,
    );
    if (!paymentMatch.ok) {
      throw new Error(
        "O pagamento aprovado não corresponde ao valor ou à moeda do pedido.",
      );
    }

    const result = await markOrderAsPaid(data.orderId, approvedPayment.id);
    if (result.stockShortfall > 0) {
      console.error(
        `[update-order-status] Pedido ${data.orderId} pago com falta de estoque: ${result.stockShortfall} unidade(s).`,
      );
    }
  } else if (existingOrder.status === "paid") {
    await refundPayment({ orderId: data.orderId });
  } else {
    const [updatedOrder] = await db
      .update(orderTable)
      .set({ status: "canceled" })
      .where(
        and(
          eq(orderTable.id, data.orderId),
          eq(orderTable.status, "pending"),
        ),
      )
      .returning();

    if (!updatedOrder) {
      throw new Error(
        "O status do pedido mudou durante a atualização. Atualize a página e tente novamente.",
      );
    }

    revalidateOrderPages();
    return updatedOrder;
  }

  const updatedOrder = await db.query.orderTable.findFirst({
    where: (order, { eq }) => eq(order.id, data.orderId),
  });

  if (!updatedOrder) {
    throw new Error("Pedido não encontrado após a atualização");
  }

  revalidateOrderPages();
  return updatedOrder;
};
