import assert from "node:assert/strict";
import test from "node:test";

import {
  classifyRefundRequestFailure,
  getExpiredOrderPaymentDisposition,
  reconcileRefunds,
} from "./refund-policy";

test("Pix refund HTTP 400 remains financially unknown", () => {
  assert.equal(classifyRefundRequestFailure(400, "pix"), "unknown");
});

test("definitive non-Pix client errors remain failed", () => {
  assert.equal(classifyRefundRequestFailure(400, "visa"), "failed");
});

test("transient provider errors remain unknown", () => {
  assert.equal(classifyRefundRequestFailure(503, "pix"), "unknown");
});

test("expired orders with only terminal payment outcomes can be canceled", () => {
  assert.equal(
    getExpiredOrderPaymentDisposition(["rejected", "cancelled"]),
    "cancel",
  );
  assert.equal(getExpiredOrderPaymentDisposition([]), "cancel");
});

test("live and unrecognized payment outcomes are never canceled", () => {
  assert.equal(getExpiredOrderPaymentDisposition(["pending"]), "wait");
  assert.equal(getExpiredOrderPaymentDisposition(["charged_back"]), "review");
  assert.equal(
    getExpiredOrderPaymentDisposition(["new_provider_status"]),
    "review",
  );
});

test("a refunded payment reconciles only with a confirmed full refund", () => {
  const fullApprovedRefund = {
    id: "refund-1",
    status: "approved",
    amount: 25,
  };

  assert.deepEqual(
    reconcileRefunds("refunded", [fullApprovedRefund], 25),
    { kind: "succeeded", refund: fullApprovedRefund },
  );
  assert.deepEqual(
    reconcileRefunds(
      "refunded",
      [{ ...fullApprovedRefund, amount: 10 }],
      25,
    ),
    { kind: "unknown" },
  );
  assert.deepEqual(reconcileRefunds("refunded", [], 25), {
    kind: "unknown",
  });
});

test("unrecognized or partial refund results stay unknown", () => {
  assert.deepEqual(
    reconcileRefunds(
      "approved",
      [{ status: "approved", amount: 10 }],
      25,
    ),
    { kind: "unknown" },
  );
  assert.deepEqual(
    reconcileRefunds("approved", [{ status: "processing", amount: 25 }], 25),
    { kind: "unknown" },
  );
});
