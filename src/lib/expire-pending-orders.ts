import { and, asc, eq } from "drizzle-orm";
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
    .set({ status: "canceled" })
    .where(and(eq(orderTable.id, orderId), eq(orderTable.status, "pending")))
    .returning({ id: orderTable.id });

  return Boolean(row);
}

export type ExpirePendingOrdersSummary = {
  examined: number;
  paid: number;
  canceled: number;
  waitingPayment: number;
  needsReview: number;
  failed: number;
};

/**
 * Varre pedidos pendentes cujo prazo venceu e, para cada um, pergunta ao Mercado Pago:
 *  - há pagamento aprovado   -> confirma o pedido (webhook perdido), se valor e moeda baterem;
 *  - há pagamento em andamento (ex.: Pix aguardando) -> não mexe;
 *  - nenhum pagamento vivo   -> cancela;
 *  - não conseguiu consultar -> NÃO cancela (nunca cancelar sem confirmação).
 * É segura para rodar mais de uma vez e em paralelo com o webhook.
 */
export async function expirePendingOrders(options: {
  findPayments: FindPaymentsForOrder;
  batchSize?: number;
}): Promise<ExpirePendingOrdersSummary> {
  const summary: ExpirePendingOrdersSummary = {
    examined: 0,
    paid: 0,
    canceled: 0,
    waitingPayment: 0,
    needsReview: 0,
    failed: 0,
  };

  const staleOrders = await db
    .select({ id: orderTable.id, totalPriceInCents: orderTable.totalPriceInCents })
    .from(orderTable)
    .where(and(eq(orderTable.status, "pending"), pendingOrderExpiredSql()))
    .orderBy(asc(orderTable.createdAt))
    .limit(options.batchSize ?? DEFAULT_BATCH_SIZE);

  for (const order of staleOrders) {
    summary.examined++;

    try {
      const payments = await options.findPayments(order.id);

      const approved = payments.find((payment) => payment.status === "approved");
      if (approved) {
        const match = checkPaymentMatchesOrder(approved, order);
        if (!match.ok) {
          summary.needsReview++;
          console.error(
            `${LOG}[REVIEW] Approved payment ${approved.id} does not match order ${order.id} (${match.reason}): ${match.detail}. Order left pending.`,
          );
          continue;
        }

        const result = await markOrderAsPaid(order.id, approved.id);
        summary.paid++;
        console.warn(
          `${LOG} Order ${order.id} confirmed as paid by reconciliation (payment ${approved.id}); the webhook had not arrived.`,
        );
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
        continue;
      }

      if (disposition === "review") {
        summary.needsReview++;
        console.error(
          `${LOG}[REVIEW] Order ${order.id} has an unrecognized or financially ambiguous payment status (${payments.map((payment) => payment.status).join(", ")}); leaving it pending.`,
        );
        continue;
      }

      if (await cancelPendingOrder(order.id)) {
        summary.canceled++;
      }
    } catch (error) {
      summary.failed++;
      console.error(`${LOG} Failed to process order ${order.id}; it will be retried on the next run:`, error);
    }
  }

  return summary;
}