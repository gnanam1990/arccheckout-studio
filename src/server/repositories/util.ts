/**
 * True when an error is a Postgres unique-violation (constraint code 23505).
 * Drizzle wraps driver errors in a `DrizzleQueryError` whose `cause` holds the
 * original `PostgresError`, so we walk the cause chain to find the code.
 */
export function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth++) {
    if (
      typeof current === "object" &&
      current !== null &&
      "code" in current &&
      (current as { code?: unknown }).code === "23505"
    ) {
      return true;
    }
    current = (current as { cause?: unknown } | null)?.cause;
  }
  return false;
}

/** Build a human-readable label for audit actors. */
export function actorLabel(email: string | undefined): string {
  return email ?? "system";
}
