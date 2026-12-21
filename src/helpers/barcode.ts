const INTERNAL_CODE_LENGTH = 5;

function generateRandomDigits(length: number): string {
  const digits: string[] = [];
  const buffer = new Uint8Array(Math.max(length * 2, 16));

  while (digits.length < length) {
    globalThis.crypto.getRandomValues(buffer);

    for (const byte of buffer) {
      // Reject >= 250 so 0-9 remain uniformly distributed (250 % 10 === 0).
      if (byte >= 250) {
        continue;
      }

      digits.push(String(byte % 10));
      if (digits.length === length) {
        break;
      }
    }
  }

  return digits.join("");
}

/** Validates a 5-digit internal store code. */
export function isValidInternalCode(value: string): boolean {
  return /^\d{5}$/.test(value);
}

/** Generates a random 5-digit numeric code for internal Code 128 labels. */
export function generateRandomBarcode(): string {
  return generateRandomDigits(INTERNAL_CODE_LENGTH);
}

/** Calculates the GS1 Mod-10 check digit for an 11-digit UPC-A payload. */
export function calculateUpcaCheckDigit(payload: string): number {
  if (!/^\d{11}$/.test(payload)) {
    throw new Error("UPC-A payload must contain exactly 11 numeric digits");
  }

  let sum = 0;
  for (let i = 0; i < 11; i++) {
    const digit = Number(payload[i]);
    sum += digit * (i % 2 === 0 ? 3 : 1);
  }

  return (10 - (sum % 10)) % 10;
}

/** Validates a 12-digit UPC-A barcode and its Mod-10 check digit. */
export function isValidUpca(value: string): boolean {
  if (!/^\d{12}$/.test(value)) {
    return false;
  }

  return calculateUpcaCheckDigit(value.slice(0, 11)) === Number(value[11]);
}

/** Normalizes scanned input (keeps 5-digit codes intact and strips leading zero from UPC-A). */
export function normalizeBarcode(value: string): string {
  const code = value.trim();

  return /^0\d{12}$/.test(code) && isValidUpca(code.slice(1))
    ? code.slice(1)
    : code;
}
