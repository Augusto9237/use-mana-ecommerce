import { and, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { orderItemTable, orderTable } from "@/db/schema";

/**
 * Política de validade dos pedidos pendentes.
 *
 * Um pedido "pending" reserva estoque, mas só por um tempo (TTL). Passado o TTL ele deixa de
 * reservar automaticamente, no momento da consulta, sem depender de nenhum job rodar.
 * A varredura (`expirePendingOrders`) apenas faz a limpeza: cancela o que expirou
 * e confirma pagamentos cujo webhook se perdeu.
 */

const DEFAULT_TTL_MINUTES = 15;
const MIN_TTL_MINUTES = 15;

export function parsePendingOrderTtlMinutes(raw: string | undefined): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_TTL_MINUTES;
  return Math.max(Math.floor(parsed), MIN_TTL_MINUTES);
}

export function getPendingOrderTtlSeconds(): number {
  return (
    parsePendingOrderTtlMinutes(process.env.PENDING_ORDER_TTL_MINUTES) * 60
  );
}

/**
 * Condições SQL baseadas no relógio do banco (o mesmo que preenche `created_at` via `now()`),
 * então não dependem do relógio nem do fuso do servidor da aplicação.
 */
export const pendingOrderExpiredSql = () =>
  sql`${orderTable.createdAt} <= now() - (${getPendingOrderTtlSeconds()}::int * interval '1 second')`;

export const pendingOrderActiveSql = () =>
  sql`${orderTable.createdAt} > now() - (${getPendingOrderTtlSeconds()}::int * interval '1 second')`;

/** Momento em que o pedido deixa de reservar estoque e de poder iniciar um pagamento. */
export function getPendingOrderExpiresAt(createdAt: Date): Date {
  return new Date(createdAt.getTime() + getPendingOrderTtlSeconds() * 1000);
}

export type OrderPayability = "payable" | "not_pending" | "expired";

export function getOrderPayability(
  order: { status: "pending" | "paid" | "canceled"; createdAt: Date },
  now: Date = new Date(),
): OrderPayability {
  if (order.status !== "pending") return "not_pending";
  if (now.getTime() >= getPendingOrderExpiresAt(order.createdAt).getTime()) {
    return "expired";
  }
  return "payable";
}

type SelectExecutor = Pick<typeof db, "select">;

/**
 * Unidades de um tamanho reservadas por pedidos pendentes AINDA válidos (dentro do TTL).
 * Pedidos pagos já tiveram o estoque baixado; cancelados e expirados não reservam nada.
 */
export async function getReservedQuantity(
  executor: SelectExecutor,
  params: { productVariantId: string; size: string },
): Promise<number> {
  const [row] = await executor
    .select({
      total: sql<number>`coalesce(sum(${orderItemTable.quantity}), 0)::int`,
    })
    .from(orderItemTable)
    .innerJoin(orderTable, eq(orderItemTable.orderId, orderTable.id))
    .where(
      and(
        eq(orderItemTable.productVariantId, params.productVariantId),
        eq(orderItemTable.size, params.size),
        eq(orderTable.status, "pending"),
        pendingOrderActiveSql(),
      ),
    );

  return Number(row?.total ?? 0);
}
