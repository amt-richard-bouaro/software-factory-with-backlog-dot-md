import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { MIGRATIONS_FOLDER, type Database } from '../../src/db/database.js';
import { relations } from '../../src/db/relations.js';

export interface TestDatabase {
  db: Database;
  close(): Promise<void>;
}

/**
 * Creates a throwaway PostgreSQL database for one test (or one test file):
 * PGlite, a real PostgreSQL compiled to WebAssembly, running in memory in the
 * test process. Each call gets its own empty database with the migrations
 * applied, so tests never share state and need no server or Docker.
 *
 * Swap it in for the app's database with
 * `.overrideProvider(getDrizzleToken()).useValue(testDb.db)`, and call
 * `close()` when done.
 */
export async function createTestDatabase(
  options: { migrationsFolder?: string } = {},
): Promise<TestDatabase> {
  const client = new PGlite();
  const db = drizzle({ client, relations });
  await migrate(db, {
    migrationsFolder: options.migrationsFolder ?? MIGRATIONS_FOLDER,
  });
  return { db, close: () => client.close() };
}
