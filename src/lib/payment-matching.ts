type PaymentForMatching = {
  currency_id?: string | null;
  transaction_amount?: number | null;
};

type OrderForMatching = {
  totalPriceInCents: number;
};

type PaymentMatchResult =
  | { ok: true }
  | {
      ok: false;
      reason: "currency_mismatch" | "amount_mismatch";
      detail: string;
    };

export function checkPaymentMatchesOrder(
  payment: PaymentForMatching,
  order: OrderForMatching,
): PaymentMatchResult {
  const paymentCurrency = (payment.currency_id ?? "").toUpperCase();
  const expectedCurrency = (
    process.env.MERCADOPAGO_CURRENCY || "BRL"
  ).toUpperCase();

  if (paymentCurrency !== expectedCurrency) {
    return {
      ok: false,
      reason: "currency_mismatch",
      detail: `payment currency ${paymentCurrency || "missing"}, expected ${expectedCurrency}`,
    };
  }

  const paymentTotalInCents =
    typeof payment.transaction_amount === "number" &&
    Number.isFinite(payment.transaction_amount)
      ? Math.round(payment.transaction_amount * 100)
      : null;

  if (paymentTotalInCents !== order.totalPriceInCents) {
    return {
      ok: false,
      reason: "amount_mismatch",
      detail: `payment amount ${paymentTotalInCents ?? "missing"} cents, order amount ${order.totalPriceInCents} cents`,
    };
  }

  return { ok: true };
}
