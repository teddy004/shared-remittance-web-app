/**
 * Unbiased, cryptographically secure integer in [0, max).
 * Uses Web Crypto because lib/api-client.ts runs in both the browser and Node.
 */
export function secureRandomInt(max: number): number {
  if (!Number.isInteger(max) || max < 1 || max > 2 ** 32) {
    throw new RangeError("max must be an integer between 1 and 2^32");
  }

  // Reject values above the largest multiple of max to avoid modulo bias.
  const limit = 2 ** 32 - (2 ** 32 % max);
  const buffer = new Uint32Array(1);
  do {
    globalThis.crypto.getRandomValues(buffer);
  } while (buffer[0] >= limit);

  return buffer[0] % max;
}

/** Random string of decimal digits; leading zeros are allowed. */
export function secureRandomDigits(length: number): string {
  return secureRandomInt(10 ** length)
    .toString()
    .padStart(length, "0");
}

/** Random hex string holding the given number of random bytes. */
export function secureRandomHex(bytes: number): string {
  return Array.from(
    globalThis.crypto.getRandomValues(new Uint8Array(bytes)),
    (byte) => byte.toString(16).padStart(2, "0")
  ).join("");
}

/** Reference numbers look like ZMN-2026-012345, or ZMN-MKT-012345. */
export function generateReferenceNumber(
  segment: string = new Date().getFullYear().toString()
): string {
  return `ZMN-${segment}-${secureRandomDigits(6)}`;
}
