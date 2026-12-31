import { join } from 'node:path';
import type { PgAsyncDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import type { relations } from './relations.js';

/**
 * The injected database: `@InjectDrizzle() private readonly db: Database`.
 *
 * Typed against the driver-independent PostgreSQL database so that services
 * work the same with node-postgres in the app and PGlite in tests.
 */
export type Database = PgAsyncDatabase<PgQueryResultHKT, typeof relations>;

/** Where drizzle-kit writes migrations (see drizzle.config.ts). */
export const MIGRATIONS_FOLDER = join(import.meta.dirname, '../../drizzle');
