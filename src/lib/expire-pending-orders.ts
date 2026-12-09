import { and, asc, eq, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { orderTable } from "@/db/schema";

import { markOrderAsPaid } from "./mark-order-as-paid";
import { checkPaymentMatchesOrder } from "./payment-matching";
import { pendingOrderExpiredSql } from "./pending-order-policy";
import { getExpiredOrderPaymentDisposition } from "./refund-policy";

const LOG = "[expire-orders]";
const DEFAULT_BATCH_SIZE = 100;
const MP_SEARCH_TIMEOUT_MS = 8_000;
const CANCELED_ORDER_RECONCILIATION_WINDOW_HOURS = 48;
const CANCELED_ORDER_RECHECK_INTERVAL_HOURS = 20;

export type PaymentSnapshot = {
  id: number | string;
  status: string;
  currency_id?: string | null;
  transaction_amount?: number | null;
};

export type FindPaymentsForOrder = (orderId: string) => Promise<PaymentSnapshot[]>;

const searchResponseSchema = z.object({
  results: z.array(
    z.object({
      id: z.union([z.number(), z.string()]),
      status: z.string(),
      currency_id: z.string().nullish(),
      transaction_amount: z.number().nullish(),
    }),
  ),
});

/** Lista os pagamentos de um pedido no Mercado Pago (o pedido é o `external_reference`). */
export async function findPaymentsByExternalReference(
  orderId: string,
): Promise<PaymentSnapshot[]> {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!token) throw new Error("MERCADOPAGO_ACCESS_TOKEN not set");

  const url = new URL("https://api.mercadopago.com/v1/payments/search");
  url.searchParams.set("external_reference", orderId);
  url.searchParams.set("sort", "date_created");
  url.searchParams.set("criteria", "desc");
  url.searchParams.set("limit", "20");

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(MP_SEARCH_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`Mercado Pago payment search failed with status ${res.status}`);
  }

  return searchResponseSchema.parse(await res.json()).results;
}

/** Cancela somente se o pedido AINDA estiver pendente (um webhook pode ter pago no meio tempo). */
export async function cancelPendingOrder(orderId: string): Promise<boolean> {
  const [row] = await db
    .update(orderTable)
    .set({
      status: "canceled",
      canceledAt: sql`clock_timestamp()`,
      latePaymentCheckedAt: sql`clock_timestamp()`,
    })
    .where(and(eq(orderTable.id, orderId), eq(orderTable.status, "pending")))
    .returning({ id: orderTable.id });

  return Boolean(row);
}

async function markCanceledOrderPaymentChecked(orderId: string): Promise<void> {
  await db
    .update(orderTable)
    .set({ latePaymentCheckedAt: sql`clock_timestamp()` })
    .where(
      and(
        eq(orderTable.id, orderId),
        eq(orderTable.status, "canceled"),
        isNull(orderTable.paymentId),
      ),
    );
}

export type ExpirePendingOrdersSummary = {
  examined: number;
  paid: number;
  latePaymentRecovered: number;
  canceled: number;
  waitingPayment: number;
  needsReview: number;
  failed: number;
};

/**
 * Reconcilia pedidos pendentes expirados e revisita cancelamentos recentes:
 *  - há pagamento aprovado   -> confirma o pedido (webhook perdido), se valor e moeda baterem;
 *  - há pagamento em andamento (ex.: Pix aguardando) -> não mexe;
 *  - nenhum pagamento vivo   -> cancela;
 *  - status financeiro desconhecido -> mantém o pedido para revisão;
 *  - não conseguiu consultar -> NÃO cancela (nunca cancelar sem confirmação).
 * Pagamentos aprovados após o cancelamento são recuperados e exigem revisão administrativa.
 * É segura para rodar mais de uma vez e em paralelo com o webhook.
 */
export async function expirePendingOrders(options: {
  findPayments: FindPaymentsForOrder;
  batchSize?: number;
}): Promise<ExpirePendingOrdersSummary> {
  const summary: ExpirePendingOrdersSummary = {
    examined: 0,
    paid: 0,
    latePaymentRecovered: 0,
    canceled: 0,
    waitingPayment: 0,
    needsReview: 0,
    failed: 0,
  };

  const batchSize = options.batchSize ?? DEFAULT_BATCH_SIZE;
  const staleOrders = await db
    .select({
      id: orderTable.id,
      totalPriceInCents: orderTable.totalPriceInCents,
      status: orderTable.status,
    })
    .from(orderTable)
    .where(and(eq(orderTable.status, "pending"), pendingOrderExpiredSql()))
    .orderBy(asc(orderTable.createdAt))
    .limit(batchSize);

  const canceledOrders = await db
    .select({
      id: orderTable.id,
      totalPriceInCents: orderTable.totalPriceInCents,
      status: orderTable.status,
    })
    .from(orderTable)
    .where(
      and(
        eq(orderTable.status, "canceled"),
        isNull(orderTable.paymentId),
        sql`${orderTable.canceledAt} >= now() - (${CANCELED_ORDER_RECONCILIATION_WINDOW_HOURS}::int * interval '1 hour')`,
        or(
          isNull(orderTable.latePaymentCheckedAt),
          sql`${orderTable.latePaymentCheckedAt} <= now() - (${CANCELED_ORDER_RECHECK_INTERVAL_HOURS}::int * interval '1 hour')`,
        ),
      ),
    )
    .orderBy(
      sql`${orderTable.latePaymentCheckedAt} asc nulls first`,
      asc(orderTable.canceledAt),
    )
    .limit(batchSize);

  const ordersToReconcile: (typeof staleOrders)[number][] = [];
  for (
    let index = 0;
    ordersToReconcile.length < batchSize &&
    (index < staleOrders.length || index < canceledOrders.length);
    index++
  ) {
    const canceledOrder = canceledOrders[index];
    if (canceledOrder) ordersToReconcile.push(canceledOrder);

    const pendingOrder = staleOrders[index];
    if (pendingOrder && ordersToReconcile.length < batchSize) {
      ordersToReconcile.push(pendingOrder);
    }
  }

  for (const order of ordersToReconcile) {
    summary.examined++;

    try {
      const payments = await options.findPayments(order.id);
      const approved = payments.find((payment) => payment.status === "approved");

      if (approved) {
        const match = checkPaymentMatchesOrder(approved, order);
        if (!match.ok) {
          summary.needsReview++;
          if (order.status === "canceled") {
            await markCanceledOrderPaymentChecked(order.id);
          }
          console.error(
            `${LOG}[REVIEW] Approved payment ${approved.id} does not match ${order.status} order ${order.id} (${match.reason}): ${match.detail}.`,
          );
          continue;
        }

        const result = await markOrderAsPaid(order.id, approved.id);
        if (!result.alreadyPaid) {
          summary.paid++;
          if (result.previousStatus === "canceled") {
            summary.latePaymentRecovered++;
          }
          console.warn(
            result.previousStatus === "canceled"
              ? `${LOG} Late approved payment ${approved.id} recovered for canceled order ${order.id}; the order requires fulfillment review.`
              : `${LOG} Order ${order.id} confirmed as paid by reconciliation (payment ${approved.id}); the webhook had not arrived.`,
          );
        }
        if (result.stockShortfall > 0) {
          console.error(
            `${LOG}[REVIEW] Order ${order.id} was paid with insufficient stock (${result.stockShortfall} unit(s) short).`,
          );
        }
        continue;
      }

      const disposition = getExpiredOrderPaymentDisposition(
        payments.map((payment) => payment.status),
      );

      if (disposition === "wait") {
        summary.waitingPayment++;
      } else if (disposition === "review") {
        summary.needsReview++;
        console.error(
          `${LOG}[REVIEW] Order ${order.id} has an unrecognized or financially ambiguous payment status (${payments.map((payment) => payment.status).join(", ")}).`,
        );
      } else if (order.status === "pending") {
        if (await cancelPendingOrder(order.id)) {
          summary.canceled++;
        }
      }

      if (order.status === "canceled") {
        await markCanceledOrderPaymentChecked(order.id);
      }
    } catch (error) {
      summary.failed++;
      console.error(
        `${LOG} Failed to reconcile order ${order.id}; it will be retried on the next run:`,
        error,
      );
    }
  }

  return summary;
}