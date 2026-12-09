"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { db } from "@/db";
import { orderTable } from "@/db/schema";
import { auth } from "@/lib/auth";

type UserWithRole = { role?: string };

export const cancelOrder = async (orderId: string) => {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    throw new Error("Usuário não autenticado");
  }

  const user = session.user as UserWithRole;
  if (user.role !== "admin") {
    throw new Error("Acesso negado: apenas administradores podem cancelar pedidos");
  }

  const existingOrder = await db.query.orderTable.findFirst({
    where: (order, { eq }) => eq(order.id, orderId),
  });

  if (!existingOrder) {
    throw new Error("Pedido não encontrado");
  }

  if (existingOrder.status === "paid") {
    throw new Error(
      "Pedidos pagos devem ser cancelados pelo fluxo de reembolso.",
    );
  }

  if (existingOrder.status !== "pending") {
    throw new Error("Somente pedidos pendentes podem ser cancelados.");
  }

  const [updatedOrder] = await db
    .update(orderTable)
    .set({ status: "canceled", canceledAt: sql`clock_timestamp()` })
    .where(
      and(
        eq(orderTable.id, orderId),
        eq(orderTable.status, "pending"),
      ),
    )
    .returning({
      id: orderTable.id,
      status: orderTable.status,
    });

  if (!updatedOrder) {
    const currentOrder = await db.query.orderTable.findFirst({
      where: (order, { eq }) => eq(order.id, orderId),
      columns: { status: true },
    });

    if (currentOrder?.status === "paid") {
      throw new Error(
        "Pedidos pagos devem ser cancelados pelo fluxo de reembolso.",
      );
    }

    throw new Error(
      "Somente pedidos pendentes podem ser cancelados. Atualize a página e tente novamente.",
    );
  }

  revalidatePath("/admin/orders");
  revalidatePath("/admin/order");
  revalidatePath("/my-orders");

  return updatedOrder;
};
