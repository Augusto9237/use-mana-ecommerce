"use server";

import { randomUUID } from "node:crypto";

import { and, eq } from "drizzle-orm";
import { Payment, PaymentRefund } from "mercadopago";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { db } from "@/db";
import { orderTable } from "@/db/schema";
import { auth } from "@/lib/auth";
import { client } from "@/lib/mercadopago";

import {
  CancelCheckoutPaymentSchema,
  cancelCheckoutPaymentSchema,
} from "./schema";

const REFUND_PROCESSING_TIMEOUT_MS = 60_000;

type RefundClaim =
  | {
      kind: "already-refunded";
      paymentId: string;
      refundId: string | null;
    }
  | {
      kind: "claimed";
      paymentId: string;
      idempotencyKey: string;
      attemptId: string;
    };

const claimRefund = async (orderId: string): Promise<RefundClaim> =>
  db.transaction(async (tx) => {
    const [order] = await tx
      .select({
        id: orderTable.id,
        status: orderTable.status,
        paymentId: orderTable.paymentId,
        refundStatus: orderTable.refundStatus,
        refundIdempotencyKey: orderTable.refundIdempotencyKey,
        refundAttemptId: orderTable.refundAttemptId,
        refundStartedAt: orderTable.refundStartedAt,
        refundProviderId: orderTable.refundProviderId,
      })
      .from(orderTable)
      .where(eq(orderTable.id, orderId))
      .for("update");

    if (!order) {
      throw new Error("Pedido não encontrado");
    }

    if (!order.paymentId) {
      throw new Error("Nenhum pagamento aprovado foi encontrado para este pedido.");
    }

    if (order.refundStatus === "succeeded") {
      return {
        kind: "already-refunded",
        paymentId: order.paymentId,
        refundId: order.refundProviderId,
      };
    }

    if (order.status !== "paid") {
      throw new Error("Apenas pedidos pagos podem ser reembolsados.");
    }

    const now = new Date();
    const processingIsRecent =
      order.refundStatus === "processing" &&
      order.refundStartedAt !== null &&
      now.getTime() - order.refundStartedAt.getTime() <
        REFUND_PROCESSING_TIMEOUT_MS;

    if (processingIsRecent) {
      throw new Error(
        "Já existe um reembolso em andamento para este pedido. Aguarde antes de tentar novamente.",
      );
    }

    const idempotencyKey =
      order.refundIdempotencyKey ?? randomUUID();
    const attemptId = randomUUID();

    await tx
      .update(orderTable)
      .set({
        refundStatus: "processing",
        refundIdempotencyKey: idempotencyKey,
        refundAttemptId: attemptId,
        refundStartedAt: now,
      })
      .where(eq(orderTable.id, order.id));

    return {
      kind: "claimed",
      paymentId: order.paymentId,
      idempotencyKey,
      attemptId,
    };
  });

const markRefundAttemptFailed = async (
  orderId: string,
  attemptId: string,
) => {
  const [failedAttempt] = await db
    .update(orderTable)
    .set({ refundStatus: "failed" })
    .where(
      and(
        eq(orderTable.id, orderId),
        eq(orderTable.refundStatus, "processing"),
        eq(orderTable.refundAttemptId, attemptId),
      ),
    )
    .returning({ id: orderTable.id });

  if (!failedAttempt) {
    console.warn(
      `[refund-mercadopago] Estado do reembolso do pedido ${orderId} mudou antes de registrar a falha.`,
    );
  }
};

const completeRefund = async (
  orderId: string,
  idempotencyKey: string,
  refundId: string | null,
) =>
  db.transaction(async (tx) => {
    const [order] = await tx
      .select({
        id: orderTable.id,
        refundStatus: orderTable.refundStatus,
        refundIdempotencyKey: orderTable.refundIdempotencyKey,
        refundProviderId: orderTable.refundProviderId,
        paymentReviewStatus: orderTable.paymentReviewStatus,
      })
      .from(orderTable)
      .where(eq(orderTable.id, orderId))
      .for("update");

    if (!order) {
      throw new Error("Pedido não encontrado ao registrar o reembolso.");
    }

    if (order.refundIdempotencyKey !== idempotencyKey) {
      throw new Error("A chave do reembolso mudou durante a operação.");
    }

    if (order.refundStatus === "succeeded") {
      return order.refundProviderId;
    }

    const [updatedOrder] = await tx
      .update(orderTable)
      .set({
        status: "canceled",
        refundStatus: "succeeded",
        refundProviderId: refundId,
        paymentReviewStatus:
          order.paymentReviewStatus === "not_required"
            ? "not_required"
            : "refunded",
      })
      .where(eq(orderTable.id, orderId))
      .returning({ id: orderTable.id });

    if (!updatedOrder) {
      throw new Error("Não foi possível registrar o reembolso do pedido.");
    }

    return refundId;
  });

export const refundPayment = async (data: CancelCheckoutPaymentSchema) => {
  const { orderId } = cancelCheckoutPaymentSchema.parse(data);

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    throw new Error("Não autorizado");
  }

  if (session.user.role !== "admin") {
    throw new Error(
      "Acesso negado: apenas administradores podem reembolsar pedidos.",
    );
  }

  const claim = await claimRefund(orderId);
  if (claim.kind === "already-refunded") {
    return {
      orderId,
      paymentId: claim.paymentId,
      refundId: claim.refundId,
      alreadyRefunded: true,
    };
  }

  const paymentRefund = new PaymentRefund(client);
  const paymentClient = new Payment(client);

  let refundResponse: Awaited<ReturnType<PaymentRefund["total"]>>;
  try {
    const payment = await paymentClient.get({ id: claim.paymentId });

    if (!payment.id) {
      throw new Error("Nenhum pagamento aprovado foi encontrado para este pedido.");
    }

    if (payment.status !== "approved") {
      throw new Error(
        "Apenas pedidos com pagamento aprovado podem ser reembolsados.",
      );
    }

    refundResponse = await paymentRefund.total({
      payment_id: claim.paymentId,
      requestOptions: {
        idempotencyKey: claim.idempotencyKey,
      },
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Erro desconhecido";

    console.error("Erro interno ao processar reembolso Mercado Pago:", {
      orderId,
      error: errorMessage,
      cause: error instanceof Error ? error.cause : undefined,
    });

    await markRefundAttemptFailed(orderId, claim.attemptId);

    const safeCustomErrors = [
      "Nenhum pagamento aprovado foi encontrado para este pedido.",
      "Apenas pedidos com pagamento aprovado podem ser reembolsados.",
    ];

    if (error instanceof Error && safeCustomErrors.includes(error.message)) {
      throw error;
    }

    throw new Error(
      "Não foi possível processar o reembolso junto à operadora de pagamento. Por favor, tente novamente ou entre em contato com o suporte.",
    );
  }

  const refundId =
    refundResponse.id === undefined ? null : String(refundResponse.id);
  let completedRefundId: string | null;
  try {
    completedRefundId = await completeRefund(
      orderId,
      claim.idempotencyKey,
      refundId,
    );
  } catch (error) {
    console.error(
      "[refund-mercadopago] O Mercado Pago aceitou o reembolso, mas não foi possível persistir o resultado.",
      { orderId, error },
    );
    throw new Error(
      "O reembolso foi enviado, mas não foi possível confirmar o resultado localmente. Tente novamente para reconciliar a operação.",
    );
  }

  revalidatePath("/admin/orders");
  revalidatePath("/my-orders");

  return {
    orderId,
    paymentId: claim.paymentId,
    refundId: completedRefundId,
    alreadyRefunded: false,
  };
};
