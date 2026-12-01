import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  cartItemTable,
  cartTable,
  orderItemTable,
  orderTable,
  productVariantTable,
} from "@/db/schema";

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

async function markOrderAsPaid(orderId: string, paymentId: number | string) {
  return db.transaction(async (tx) => {
    const [existingOrder] = await tx
      .select({
        id: orderTable.id,
        status: orderTable.status,
        userId: orderTable.userId,
      })
      .from(orderTable)
      .where(eq(orderTable.id, orderId))
      .for("update");

    if (!existingOrder) {
      // The order was found right before this transaction; if it vanished, fail so Mercado Pago retries.
      throw new Error(`Cannot mark order ${orderId} as paid: order not found.`);
    }

    if (existingOrder.status === "paid") {
      console.log(`Order ${orderId} already marked as paid; skipping duplicate processing.`);
      return { alreadyPaid: true, stockShortfall: 0 };
    }

    await tx
      .update(orderTable)
      .set({ status: "paid", paymentId: String(paymentId) })
      .where(eq(orderTable.id, orderId));

    const items = await tx
      .select({
        productVariantId: orderItemTable.productVariantId,
        size: orderItemTable.size,
        quantity: orderItemTable.quantity,
      })
      .from(orderItemTable)
      .where(eq(orderItemTable.orderId, orderId));

    // Lock variants in a stable order so concurrent payments cannot deadlock.
    const quantityByVariantAndSize = new Map<string, Map<string, number>>();
    let stockShortfall = 0;

    for (const item of items) {
      if (!item.size) {
        stockShortfall += item.quantity;
        continue;
      }

      const quantityBySize =
        quantityByVariantAndSize.get(item.productVariantId) ?? new Map();
      quantityBySize.set(
        item.size,
        (quantityBySize.get(item.size) ?? 0) + item.quantity,
      );
      quantityByVariantAndSize.set(item.productVariantId, quantityBySize);
    }
    const variantIds = [
      ...new Set(items.map((item) => item.productVariantId)),
    ].sort();

    for (const variantId of variantIds) {
      const [variant] = await tx
        .select({ sizeInStock: productVariantTable.sizeInStock })
        .from(productVariantTable)
        .where(eq(productVariantTable.id, variantId))
        .for("update");

      if (!variant) {
        throw new Error(
          `Product variant ${variantId} not found for order ${orderId}.`,
        );
      }

      const quantityBySize =
        quantityByVariantAndSize.get(variantId) ?? new Map<string, number>();
      const sizeInStock = variant.sizeInStock.map((stockItem) => {
        const quantityToSubtract = quantityBySize.get(stockItem.size);
        if (quantityToSubtract === undefined) return stockItem;

        const quantitySubtracted = Math.min(
          stockItem.stock,
          quantityToSubtract,
        );
        quantityBySize.delete(stockItem.size);
        stockShortfall += quantityToSubtract - quantitySubtracted;

        return {
          ...stockItem,
          stock: stockItem.stock - quantitySubtracted,
        };
      });

      // Unknown sizes (including legacy order items without a saved size) are never
      // deducted from another size; report them for manual review instead.
      for (const quantity of quantityBySize.values()) {
        stockShortfall += quantity;
      }

      await tx
        .update(productVariantTable)
        .set({ sizeInStock })
        .where(eq(productVariantTable.id, variantId));
    }

    const [cart] = await tx
      .select({ id: cartTable.id })
      .from(cartTable)
      .where(eq(cartTable.userId, existingOrder.userId))
      .for("update");

    if (cart) {
      // Remove only what was bought; items added to the cart after the order was created stay.
      const purchasedVariantSizes = items.filter(
        (item): item is (typeof items)[number] & { size: string } =>
          item.size !== null,
      );

      if (purchasedVariantSizes.length > 0) {
        await tx
          .delete(cartItemTable)
          .where(
            and(
              eq(cartItemTable.cartId, cart.id),
              or(
                ...purchasedVariantSizes.map((item) =>
                  and(
                    eq(cartItemTable.productVariantId, item.productVariantId),
                    eq(cartItemTable.size, item.size),
                  ),
                ),
              ),
            ),
          );
      }

      const [remainingItem] = await tx
        .select({ id: cartItemTable.id })
        .from(cartItemTable)
        .where(eq(cartItemTable.cartId, cart.id))
        .limit(1);

      if (!remainingItem) {
        await tx.delete(cartTable).where(eq(cartTable.id, cart.id));
      }
      console.log(
        `Cart cleared for user ${existingOrder.userId} after payment confirmation of order ${orderId}.`,
      );
    }

    return { alreadyPaid: false, stockShortfall };
  });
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