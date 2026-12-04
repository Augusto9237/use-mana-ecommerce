import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { orderTable } from "@/db/schema";
import { markOrderAsPaid } from "@/lib/mark-order-as-paid";

const MP_FETCH_TIMEOUT_MS = 8_000;

// Mercado Pago only re-sends a notification when we answer outside 2xx:
//  - 2xx: handled, or a case that re-sending would never fix (ignored event, unknown order, mismatch).
//  - 401: invalid signature.
//  - 5xx: temporary failure (database, network, Mercado Pago API, missing config) -> we WANT the retry.
const bodySchema = z.object({ type: z.string().optional() });

const paymentSchema = z.object({
  id: z.union([z.number(), z.string()]),
  status: z.string(),
  external_reference: z.string().nullish(),
  currency_id: z.string().nullish(),
  transaction_amount: z.number().nullish(),
});

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function isValidWebhookSignature(
  dataId: string | null,
  requestId: string | null,
  signature: string | null,
): { valid: boolean; reason?: string } {
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;

  if (!secret) {
    return { valid: false, reason: "missing_secret" };
  }
  if (!signature) {
    return { valid: false, reason: "missing_signature_header" };
  }

  const signatureParts = new Map(
    signature.split(",").map((part) => {
      const [key, value] = part.trim().split("=", 2);
      return [key, value];
    }),
  );
  const timestamp = signatureParts.get("ts");
  const receivedSignature = signatureParts.get("v1");

  if (!timestamp || !receivedSignature || !/^[a-f\d]{64}$/i.test(receivedSignature)) {
    return { valid: false, reason: "malformed_signature_header" };
  }

  const manifestParts = [
    dataId ? `id:${dataId.toLowerCase()}` : null,
    requestId ? `request-id:${requestId}` : null,
    `ts:${timestamp}`,
  ].filter(Boolean);
  const manifest = `${manifestParts.join(";")};`;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(manifest, "utf8")
    .digest("hex");

  try {
    const valid = crypto.timingSafeEqual(
        Buffer.from(receivedSignature, "hex"),
        Buffer.from(expected, "hex"),
      );
    return valid ? { valid: true } : { valid: false, reason: "signature_mismatch" };
  } catch {
    return { valid: false, reason: "malformed_signature_header" };
  }
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const requestUrl = new URL(req.url);
    // The id covered by Mercado Pago's signature is the one in the query string; only it is used from here on.
    const dataId = requestUrl.searchParams.get("data.id");
    const signature = req.headers.get("x-signature");
    const requestId = req.headers.get("x-request-id");
    const signatureValidation = isValidWebhookSignature(dataId, requestId, signature);

    if (!signatureValidation.valid) {
      if (signatureValidation.reason === "missing_secret") {
        console.error("MERCADOPAGO_WEBHOOK_SECRET not set — cannot verify webhook signature.");
        return NextResponse.json({ ok: false }, { status: 500 });
      }
      console.warn(
        `Mercado Pago webhook rejected: invalid signature (${signatureValidation.reason}).`,
      );
      return NextResponse.json({ ok: false }, { status: 401 });
    }

    const parsedBody = bodySchema.safeParse(safeJson(rawBody));
    const eventType =
      requestUrl.searchParams.get("type") ??
      (parsedBody.success ? parsedBody.data.type : undefined);
    const paymentId = dataId;

    if (eventType !== "payment" || !paymentId) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
    if (!mpToken) {
      console.error("MERCADOPAGO_ACCESS_TOKEN not set — cannot fetch payment details.");
      return NextResponse.json({ ok: false }, { status: 500 });
    }

    let res: Response;
    try {
      res = await fetch(
        `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
        {
          headers: { Authorization: `Bearer ${mpToken}` },
          cache: "no-store",
          signal: AbortSignal.timeout(MP_FETCH_TIMEOUT_MS),
        },
      );
    } catch (error) {
      console.error(`Network error fetching payment ${paymentId} from Mercado Pago:`, error);
      return NextResponse.json({ ok: false }, { status: 502 });
    }

    if (res.status === 404) {
      // Payment does not exist (e.g. "Simulate notification" in the dashboard); a retry would not help.
      console.warn(`Payment ${paymentId} does not exist in Mercado Pago.`);
      return NextResponse.json({ ok: true, processed: false, reason: "payment_not_found" });
    }

    if (!res.ok) {
      console.error(`Failed to fetch payment ${paymentId} from Mercado Pago:`, res.status);
      return NextResponse.json({ ok: false }, { status: 502 });
    }

    const parsedPayment = paymentSchema.safeParse(await res.json());
    if (!parsedPayment.success) {
      console.error(`Unexpected Mercado Pago response for payment ${paymentId}:`, parsedPayment.error.message);
      return NextResponse.json({ ok: false }, { status: 502 });
    }
    const payment = parsedPayment.data;
    const paymentStatus = payment.status.toLowerCase();

    if (paymentStatus !== "approved") {
      console.warn(`Payment ${paymentId} is not approved. Current status: ${paymentStatus}`);
      return NextResponse.json({ ok: true, processed: false, status: paymentStatus });
    }

    // external_reference must be the order UUID: any other value would make Postgres throw,
    // we would answer 5xx and Mercado Pago would retry forever.
    const externalReferenceResult = z.uuid().safeParse(payment.external_reference);
    if (!externalReferenceResult.success) {
      console.warn(`[REVIEW] Approved payment ${paymentId} has no valid external_reference.`);
      return NextResponse.json({ ok: true, processed: false, reason: "missing_external_reference" });
    }
    const externalReference = externalReferenceResult.data;

    const order = await db.query.orderTable.findFirst({
      where: eq(orderTable.id, externalReference),
      columns: {
        id: true,
        totalPriceInCents: true,
        status: true,
      },
    });

    if (!order) {
      console.error(`[REVIEW] Approved payment ${paymentId} references unknown order ${externalReference}.`);
      return NextResponse.json({ ok: true, processed: false, reason: "unknown_order" });
    }

    const paymentCurrency = (payment.currency_id ?? "").toUpperCase();
    const expectedCurrency = (process.env.MERCADOPAGO_CURRENCY || "BRL").toUpperCase();

    if (paymentCurrency !== expectedCurrency) {
      console.error(
        `[REVIEW] Payment currency mismatch for order ${externalReference}: payment=${paymentCurrency || "missing"}, expected=${expectedCurrency}`,
      );
      return NextResponse.json({ ok: true, processed: false, reason: "currency_mismatch" });
    }

    // transaction_amount = items + shipping, without installment interest paid by the buyer.
    const paymentTotalCents = Math.round((payment.transaction_amount ?? 0) * 100);
    const orderTotalCents = Number(order.totalPriceInCents ?? 0);

    if (paymentTotalCents !== orderTotalCents) {
      console.error(
        `[REVIEW] Payment amount mismatch for order ${externalReference}: payment=${paymentTotalCents}, order=${orderTotalCents}. Payment ${paymentId} is approved but the order was NOT marked as paid.`,
      );
      return NextResponse.json({ ok: true, processed: false, reason: "amount_mismatch" });
    }

    const result = await markOrderAsPaid(externalReference, payment.id);

    if (result.previousStatus === "canceled") {
      console.error(
        `[REVIEW] Late approved payment ${payment.id} restored canceled order ${externalReference} to paid. Review fulfillment and stock.`,
      );
    }

    if (result.stockShortfall > 0) {
      console.error(
        `[REVIEW] Order ${externalReference} was paid with insufficient stock (${result.stockShortfall} unit(s) short).`,
      );
    }

    return NextResponse.json({ ok: true, processed: !result.alreadyPaid, orderId: externalReference });
  } catch (error) {
    // Unexpected error (e.g. database down): 5xx so Mercado Pago retries the notification.
    console.error("Webhook processing error:", error);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}