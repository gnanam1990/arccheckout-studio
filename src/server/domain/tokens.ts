import { createHash, randomBytes, randomUUID } from "node:crypto";

const TOKEN_BYTES = 32;

/** Generate a random, URL-safe public checkout token. Raw value is returned
 *  to the caller once and never stored. */
export function generatePublicToken(): string {
  return `cs_${randomBytes(TOKEN_BYTES).toString("hex")}`;
}

/** Hash a raw token for storage. We store only the SHA-256 hash. */
export function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

/** Generate a random signing secret for webhook endpoints. */
export function generateSecret(bytes = 32): string {
  return randomBytes(bytes).toString("hex");
}

/** Convenience: a new random UUID. */
export function generateId(): string {
  return randomUUID();
}
