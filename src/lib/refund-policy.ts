export type RefundRequestFailureStatus = "failed" | "unknown";

export function classifyRefundRequestFailure(
  httpStatus: number | null,
  paymentMethodId: string | null | undefined,
): RefundRequestFailureStatus {
  if (paymentMethodId?.toLowerCase() === "pix" && httpStatus === 400) {
    return "unknown";
  }

  const isDefinitiveRejection =
    httpStatus !== null &&
    httpStatus >= 400 &&
    httpStatus < 500 &&
    httpStatus !== 408 &&
    httpStatus !== 409 &&
    httpStatus !== 429;

  return isDefinitiveRejection ? "failed" : "unknown";
}

const LIVE_PAYMENT_STATUSES = new Set([
  "pending",
  "in_process",
  "authorized",
  "in_mediation",
]);
const SAFE_TO_CANCEL_PAYMENT_STATUSES = new Set([
  "rejected",
  "cancelled",
  "canceled",
  "refunded",
]);

export type ExpiredOrderPaymentDisposition = "cancel" | "wait" | "review";

export function getExpiredOrderPaymentDisposition(
  paymentStatuses: string[],
): ExpiredOrderPaymentDisposition {
  if (paymentStatuses.length === 0) return "cancel";
  if (paymentStatuses.some((status) => LIVE_PAYMENT_STATUSES.has(status))) {
    return "wait";
  }
  if (
    paymentStatuses.every((status) =>
      SAFE_TO_CANCEL_PAYMENT_STATUSES.has(status),
    )
  ) {
    return "cancel";
  }
  return "review";
}

export type RefundSnapshot = {
  id?: number | string;
  status?: string;
  amount?: number | null;
};

export type RefundReconciliation =
  | { kind: "succeeded"; refund: RefundSnapshot }
  | { kind: "processing" | "failed" | "retry" | "unknown" };

export function reconcileRefunds(
  paymentStatus: string,
  refunds: RefundSnapshot[],
  paymentAmount: number | null | undefined,
): RefundReconciliation {
  const isFullAmountRefund = (refund: RefundSnapshot) =>
    typeof refund.amount === "number" &&
    typeof paymentAmount === "number" &&
    Math.round(refund.amount * 100) === Math.round(paymentAmount * 100);

  const approvedRefund = refunds.find(
    (refund) => refund.status === "approved" && isFullAmountRefund(refund),
  );
  if (approvedRefund) {
    return { kind: "succeeded", refund: approvedRefund };
  }

  if (paymentStatus === "refunded") {
    return { kind: "unknown" };
  }

  if (
    refunds.some(
      (refund) =>
        (refund.status === "pending" || refund.status === "in_process") &&
        isFullAmountRefund(refund),
    )
  ) {
    return { kind: "processing" };
  }

  if (
    refunds.length > 0 &&
    refunds.every(
      (refund) =>
        refund.status === "rejected" || refund.status === "cancelled",
    )
  ) {
    return { kind: "failed" };
  }

  return refunds.length === 0 ? { kind: "retry" } : { kind: "unknown" };
}
