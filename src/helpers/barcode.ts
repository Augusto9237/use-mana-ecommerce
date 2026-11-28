const barcodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateRandomBarcode() {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const suffix = Array.from(bytes, (byte) => barcodeAlphabet[byte & 31]).join("");

  return `M${suffix}`;
}
