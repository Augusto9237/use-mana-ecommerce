"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { orderTable } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-require";
import { UpdateOrderStatusSchema, updateOrderStatusSchema } from "./schema";

export const updateOrderStatus = async (data: UpdateOrderStatusSchema) => {
  await requireAdmin();
  updateOrderStatusSchema.parse(data);

  // Verificar se o pedido existe
  const existingOrder = await db.query.orderTable.findFirst({
    where: (order, { eq }) => eq(order.id, data.orderId),
  });

  if (!existingOrder) {
    throw new Error("Pedido não encontrado");
  }

  const [updatedOrder] = await db
    .update(orderTable)
    .set({
      status: data.status,
    })
    .where(eq(orderTable.id, data.orderId))
    .returning();

  revalidatePath("/admin/orders");
  revalidatePath("/admin/order");
  revalidatePath("/my-orders");

  return updatedOrder;
};
