import type { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  createTestDatabase,
  type TestDatabase,
} from '../../test/utils/test-database.js';
import { AppModule } from '../app.module.js';

/** Rate limits on the whole app. Supertest calls all come from one IP. */
describe('Rate limiting (HTTP)', () => {
  let testDb: TestDatabase;
  let app: INestApplication<App>;

  const password = 'correct horse battery';

  beforeEach(async () => {
    testDb = await createTestDatabase();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDrizzleToken())
      .useValue(testDb.db)
      // The default scrypt cost takes ~0.3 s per hash.
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = moduleRef.createNestApplication<INestApplication<App>>();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    await testDb.close();
  });

  const signIn = (email: string, pw = 'wrong password') =>
    request(app.getHttpServer())
      .post('/auth/sign-in')
      .send({ email, password: pw });

  const signUp = (email: string) =>
    request(app.getHttpServer())
      .post('/auth/sign-up')
      .send({ email, password });

  /** Sends `count` requests one after the other: their statuses. */
  async function statuses(count: number, send: (i: number) => request.Test) {
    const result: number[] = [];
    for (let i = 0; i < count; i++) result.push((await send(i)).status);
    return result;
  }

  function expectTooManyRequests(res: request.Response) {
    expect(res.status).toBe(429);
    const retryAfter = Number(res.headers['retry-after']);
    expect(Number.isInteger(retryAfter)).toBe(true);
    expect(retryAfter).toBeGreaterThanOrEqual(1);
    expect(retryAfter).toBeLessThanOrEqual(60);
  }

  describe('POST /auth/sign-in', () => {
    it('allows 5 attempts per email a minute, then answers 429 with Retry-After', async () => {
      expect(await statuses(5, () => signIn('ann@example.com'))).toEqual(
        Array(5).fill(401),
      );

      expectTooManyRequests(await signIn('ann@example.com'));
    });

    it('refuses even the right password once the email is over its limit', async () => {
      await signUp('ann@example.com').expect(201);
      await statuses(5, () => signIn('ann@example.com'));

      expectTooManyRequests(await signIn('ann@example.com', password));
    });

    it('counts an email however it is cased or padded', async () => {
      await statuses(5, (i) =>
        signIn(i % 2 ? ' Ann@Example.COM ' : 'ann@example.com'),
      );

      expectTooManyRequests(await signIn('ANN@example.com'));
    });

    it('keeps counting other emails separately', async () => {
      await statuses(5, () => signIn('ann@example.com'));

      await signIn('bob@example.com').expect(401);
    });

    it('allows 10 attempts per IP a minute, whatever the emails', async () => {
      expect(
        await statuses(10, (i) => signIn(`user${i}@example.com`)),
      ).toEqual(Array(10).fill(401));

      expectTooManyRequests(await signIn('someone.new@example.com'));
    });

    it('limits requests without a usable email per IP', async () => {
      expect(await statuses(10, () => signIn(42 as never))).toEqual(
        Array(10).fill(400),
      );

      expectTooManyRequests(await signIn(42 as never));
    });
  });

  describe('POST /auth/sign-up', () => {
    it('allows 5 attempts per email a minute', async () => {
      expect(await statuses(5, () => signUp('ann@example.com'))).toEqual([
        201, 409, 409, 409, 409,
      ]);

      expectTooManyRequests(await signUp(' ANN@example.com'));
    });

    it('allows 10 attempts per IP a minute, whatever the emails', async () => {
      expect(
        await statuses(10, (i) => signUp(`user${i}@example.com`)),
      ).toEqual(Array(10).fill(201));

      expectTooManyRequests(await signUp('someone.new@example.com'));
    });

    it('has its own budget, separate from sign-in', async () => {
      await statuses(5, () => signIn('ann@example.com'));

      await signUp('ann@example.com').expect(201);
    });
  });

  describe('GET /shared/:token', () => {
    const view = (token: string) =>
      request(app.getHttpServer()).get(`/shared/${token}`);

    it('allows 30 requests per IP a minute, whatever the tokens', async () => {
      expect(await statuses(30, (i) => view(`guess-${i}`))).toEqual(
        Array(30).fill(404),
      );

      expectTooManyRequests(await view('another-guess'));
    });
  });

  describe('every other route', () => {
    it('allows 100 requests per IP a minute, counted before authentication', async () => {
      const me = () => request(app.getHttpServer()).get('/auth/me');

      expect(await statuses(100, me)).toEqual(Array(100).fill(401));

      expectTooManyRequests(await me());
    });
  });
});
