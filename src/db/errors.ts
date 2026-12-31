/**
 * Whether a query failed on a unique constraint (PostgreSQL `23505`).
 */
export function isUniqueViolation(error: unknown): boolean {
  return hasPostgresCode(error, '23505');
}

/**
 * Whether a query failed on a foreign key constraint (PostgreSQL `23503`),
 * e.g. an insert that references a row deleted meanwhile.
 */
export function isForeignKeyViolation(error: unknown): boolean {
  return hasPostgresCode(error, '23503');
}

/** Drizzle wraps the driver's error, so walk the `cause` chain. */
function hasPostgresCode(error: unknown, code: string): boolean {
  for (
    let e = error as { code?: string; cause?: unknown } | undefined;
    e;
    e = e.cause as typeof e
  ) {
    if (e.code === code) return true;
  }
  return false;
}
