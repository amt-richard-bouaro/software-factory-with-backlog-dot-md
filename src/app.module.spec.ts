import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getDrizzleToken } from '@nestjs/drizzle';
import type { Pool } from 'pg';
import type { Env } from './config/env.schema.js';

// The test environment (vitest.config.ts) provides a valid configuration;
// each test changes it with vi.stubEnv(). ConfigModule.forRoot() validates
// when app.module.ts is imported, so boot() imports a fresh copy.
describe('AppModule configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  async function boot() {
    vi.resetModules();
    const { AppModule } = await import('./app.module.js');
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    return moduleRef;
  }

  it('serves the validated, typed values through a global ConfigService', async () => {
    vi.stubEnv('PORT', '4321');
    const moduleRef = await boot();
    const config = moduleRef.get<ConfigService<Env, true>>(ConfigService);

    expect(config.get('PORT', { infer: true })).toBe(4321);
    expect(config.get('DATABASE_URL', { infer: true })).toBe(
      'postgres://test:test@localhost:5432/playlist_share_test',
    );
    await moduleRef.close();
  });

  it('registers a PostgreSQL database on DATABASE_URL without connecting at startup', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://app:secret@db.internal:6543/app');
    const moduleRef = await boot();
    const db = moduleRef.get<{ $client: Pool }>(getDrizzleToken());

    expect(db.$client.options.connectionString).toBe(
      'postgres://app:secret@db.internal:6543/app',
    );
    expect(db.$client.totalCount).toBe(0);
    await moduleRef.close();
  });

  it('refuses to start when a required variable is missing', async () => {
    vi.stubEnv('DATABASE_URL', undefined);
    vi.stubEnv('SESSION_SECRET', undefined);

    const error = await boot().then(
      () => undefined,
      (err: unknown) => err,
    );
    expect(error).toBeInstanceOf(Error);
    const { message } = error as Error;
    expect(message).toMatch(/^Config validation error:/);
    expect(message).toContain('DATABASE_URL: is required');
    expect(message).toContain('SESSION_SECRET: is required');
  });

  it('refuses to start on a malformed value without echoing the secret', async () => {
    vi.stubEnv('SESSION_SECRET', 'too-short-secret');

    await expect(boot()).rejects.toThrow(
      /SESSION_SECRET.*at least 32 characters/,
    );
    await expect(boot()).rejects.not.toThrow(/too-short-secret/);
  });
});
