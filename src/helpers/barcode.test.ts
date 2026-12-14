import assert from "node:assert/strict";
import test from "node:test";

import bwipjs from "bwip-js/node";

import {
  calculateUpcaCheckDigit,
  generateRandomBarcode,
  isValidUpca,
} from "./barcode";

test("calculateUpcaCheckDigit computes standard GS1 Mod-10 check digits", () => {
  assert.equal(calculateUpcaCheckDigit("01234567890"), 5);
  assert.equal(calculateUpcaCheckDigit("03600029145"), 2);
  assert.equal(calculateUpcaCheckDigit("41234567890"), 3);
  assert.equal(calculateUpcaCheckDigit("00000000000"), 0);
});

test("calculateUpcaCheckDigit rejects non-11-digit payloads", () => {
  assert.throws(() => calculateUpcaCheckDigit("1234567890"));
  assert.throws(() => calculateUpcaCheckDigit("123456789012"));
  assert.throws(() => calculateUpcaCheckDigit("4123456789A"));
});

test("isValidUpca validates 12-digit UPC-A codes and rejects invalid ones", () => {
  assert.equal(isValidUpca("036000291452"), true);
  assert.equal(isValidUpca("412345678903"), true);
  assert.equal(isValidUpca("036000291453"), false);
  assert.equal(isValidUpca("MABCDEFGHJKLM"), false);
  assert.equal(isValidUpca("03600029145"), false);
  assert.equal(isValidUpca("0360002914520"), false);
});

test("generateRandomBarcode produces valid 12-digit retail UPC-A codes accepted by bwip-js", () => {
  const generated = new Set<string>();

  for (let i = 0; i < 50; i++) {
    const code = generateRandomBarcode();
    assert.match(code, /^4\d{11}$/);
    assert.equal(isValidUpca(code), true);
    generated.add(code);

    const svg = bwipjs.toSVG({
      bcid: "upca",
      text: code,
      scale: 2,
      height: 12,
      includetext: true,
      textxalign: "center",
      padding: 8,
    });
    assert.ok(svg.startsWith("<svg"));
  }

  assert.equal(generated.size, 50);
});
