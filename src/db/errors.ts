/**
 * Whether a query failed on a unique constraint (PostgreSQL `23505`).
 * Drizzle wraps the driver's error, so walk the `cause` chain.
 */
export function isUniqueViolation(error: unknown): boolean {
  for (
    let e = error as { code?: string; cause?: unknown } | undefined;
    e;
    e = e.cause as typeof e
  ) {
    if (e.code === '23505') return true;
  }
  return false;
}
