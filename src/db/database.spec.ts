import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle, getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import { sql } from 'drizzle-orm';
import {
  createTestDatabase,
  type TestDatabase,
} from '../../test/utils/test-database.js';
import { AppModule } from '../app.module.js';
import type { Database } from './database.js';

@Injectable()
class GreetingService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async greet(name: string) {
    const result = await this.db.execute<{ greeting: string }>(
      sql`select 'hello ' || ${name} as greeting`,
    );
    return result.rows[0].greeting;
  }
}

describe('Database', () => {
  const opened: TestDatabase[] = [];
  async function testDatabase(migrationsFolder?: string) {
    const testDb = await createTestDatabase({ migrationsFolder });
    opened.push(testDb);
    return testDb;
  }

  afterEach(async () => {
    await Promise.all(opened.splice(0).map((testDb) => testDb.close()));
  });

  it('is injectable in services, and tests can swap in a test database', async () => {
    const testDb = await testDatabase();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      providers: [GreetingService],
    })
      .overrideProvider(getDrizzleToken())
      .useValue(testDb.db)
      .compile();

    await expect(moduleRef.get(GreetingService).greet('drizzle')).resolves.toBe(
      'hello drizzle',
    );
    await moduleRef.close();
  });

  it('gives every test its own database', async () => {
    const first = await testDatabase();
    const second = await testDatabase();

    await first.db.execute(sql`create table isolation_probe (id int)`);

    const hasProbe = async (db: Database) => {
      const result = await db.execute<{ exists: boolean }>(
        sql`select to_regclass('public.isolation_probe') is not null as exists`,
      );
      return result.rows[0].exists;
    };
    await expect(hasProbe(first.db)).resolves.toBe(true);
    await expect(hasProbe(second.db)).resolves.toBe(false);
  });

  it('applies the migrations to the test database', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'migrations-'));
    try {
      const migration = join(folder, '20261231000000_create_widgets');
      mkdirSync(migration);
      writeFileSync(
        join(migration, 'migration.sql'),
        'CREATE TABLE "widgets" ("id" serial PRIMARY KEY);\n--> statement-breakpoint\nINSERT INTO "widgets" DEFAULT VALUES;',
      );

      const { db } = await testDatabase(folder);

      const result = await db.execute<{ count: number }>(
        sql`select count(*)::int as count from widgets`,
      );
      expect(result.rows).toEqual([{ count: 1 }]);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("applies the project's migrations from drizzle/", async () => {
    await expect(testDatabase()).resolves.toBeDefined();
  });
});
