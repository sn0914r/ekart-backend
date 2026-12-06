import crypto from "crypto";

/**
 * Compares two strings in constant time to stop timing attack hackers.
 */
export function timingSafeCompare(a: string, b: string): boolean {
  const bufferA = Buffer.from(a, "utf-8");
  const bufferB = Buffer.from(b, "utf-8");

  if (bufferA.length !== bufferB.length) {
    return false;
  }

  return crypto.timingSafeEqual(bufferA, bufferB);
}

/**
 * Generates an HMAC-SHA256 hex signature from payload and secret key.
 */
export function createHmacSignature(
  data: string | object,
  secret: string,
): string {
  const payload = typeof data === "string" ? data : JSON.stringify(data);
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

/**
 * Verifies an incoming webhook signature against the expected payload and secret.
 */
export function verifyHmacSignature(
  data: string | object,
  secret: string,
  signature: string,
): boolean {
  const expected = createHmacSignature(data, secret);
  return timingSafeCompare(signature, expected);
}
