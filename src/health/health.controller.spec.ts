import { Logger, type INestApplication } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  createTestDatabase,
  type TestDatabase,
} from '../../test/utils/test-database.js';
import { AppModule } from '../app.module.js';

describe('Health (HTTP)', () => {
  let testDb: TestDatabase;
  let app: INestApplication<App>;

  beforeEach(async () => {
    testDb = await createTestDatabase();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDrizzleToken())
      .useValue(testDb.db)
      .compile();
    // No logs: Terminus logs every failed check, which these tests cause.
    app = moduleRef.createNestApplication<INestApplication<App>>({
      logger: false,
    });
    await app.init();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
    await testDb.close();
  });

  const get = (path: string) => request(app.getHttpServer()).get(path);

  describe('GET /health/live', () => {
    it('answers 200 without signing in', async () => {
      const res = await get('/health/live').expect(200);
      expect(res.body).toEqual({ status: 'ok' });
    });

    it('never queries the database: a restart would not fix it', async () => {
      const execute = vi
        .spyOn(testDb.db, 'execute')
        .mockRejectedValue(new Error('database down'));

      await get('/health/live').expect(200);
      expect(execute).not.toHaveBeenCalled();
    });
  });

  describe('GET /health/ready', () => {
    it('answers 200 when the database answers, without signing in', async () => {
      const res = await get('/health/ready').expect(200);
      expect(res.body).toMatchObject({
        status: 'ok',
        info: { database: { status: 'up' } },
      });
    });

    it('answers 503 when the database is down, logging the driver error instead of answering it', async () => {
      const logError = vi
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => {});
      // As drizzle reports it: the driver's error is the cause.
      vi.spyOn(testDb.db, 'execute').mockRejectedValue(
        new Error('Failed query: select 1', {
          cause: new Error('connect ECONNREFUSED 10.0.0.7:5432 (user app)'),
        }),
      );

      const res = await get('/health/ready').expect(503);
      expect(res.body).toMatchObject({
        status: 'error',
        error: {
          database: { status: 'down', message: 'Database unavailable' },
        },
      });
      expect(JSON.stringify(res.body)).not.toContain('10.0.0.7');
      expect(logError).toHaveBeenCalledWith(
        'Database health check failed',
        expect.stringContaining('ECONNREFUSED 10.0.0.7:5432'),
      );
    });

    it('answers 503 when the database hangs', async () => {
      vi.spyOn(testDb.db, 'execute').mockReturnValue(
        new Promise(() => {}) as ReturnType<TestDatabase['db']['execute']>,
      );

      const res = await get('/health/ready').expect(503);
      expect(res.body).toMatchObject({
        status: 'error',
        error: { database: { status: 'down' } },
      });
    });
  });
});
