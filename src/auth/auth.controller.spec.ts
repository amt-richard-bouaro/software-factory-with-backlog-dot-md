import type { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  createTestDatabase,
  type TestDatabase,
} from '../../test/utils/test-database.js';
import { AppModule } from '../app.module.js';
import { sessions, users } from '../db/schema.js';

describe('Auth (HTTP)', () => {
  let testDb: TestDatabase;
  let app: INestApplication<App>;

  /** The whole app on the test database: a "restart" is a new one on the same database. */
  async function startApp() {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDrizzleToken())
      .useValue(testDb.db)
      // The default scrypt cost takes ~0.3 s per hash.
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    const started = moduleRef.createNestApplication<INestApplication<App>>();
    await started.init();
    return started;
  }

  const credentials = {
    email: 'ann@example.com',
    password: 'correct horse battery',
  };

  function signUp(body: object = credentials) {
    return request(app.getHttpServer()).post('/auth/sign-up').send(body);
  }

  function signIn(body: object = credentials) {
    return request(app.getHttpServer()).post('/auth/sign-in').send(body);
  }

  /** The `name=value` part of the session cookie set by a response. */
  function sessionCookie(res: request.Response): string {
    const setCookie = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
    const cookie = setCookie.find((c) => c.startsWith('__Host-sid='));
    if (!cookie)
      throw new Error(`no session cookie in ${JSON.stringify(setCookie)}`);
    return cookie.split(';')[0];
  }

  async function signedIn() {
    await signUp().expect(201);
    return sessionCookie(await signIn().expect(200));
  }

  function me(cookie?: string) {
    const req = request(app.getHttpServer()).get('/auth/me');
    return cookie ? req.set('Cookie', cookie) : req;
  }

  beforeEach(async () => {
    testDb = await createTestDatabase();
    app = await startApp();
  });

  afterEach(async () => {
    await app.close();
    await testDb.close();
  });

  describe('POST /auth/sign-up', () => {
    it('creates the user with a hashed password and returns it without the hash', async () => {
      const res = await signUp().expect(201);

      expect(res.body).toEqual({
        id: expect.any(String),
        email: 'ann@example.com',
        displayName: null,
        createdAt: expect.any(String),
      });
      const [row] = await testDb.db
        .select()
        .from(users)
        .where(eq(users.id, res.body.id));
      expect(row.passwordHash).not.toContain(credentials.password);
      await expect(
        new PasswordHasher().verify(credentials.password, row.passwordHash),
      ).resolves.toBe(true);
    });

    it('stores an optional display name, trimmed', async () => {
      const res = await signUp({
        ...credentials,
        displayName: '  Ann Lee ',
      }).expect(201);

      expect(res.body).toMatchObject({ displayName: 'Ann Lee' });
      const [row] = await testDb.db
        .select()
        .from(users)
        .where(eq(users.id, res.body.id));
      expect(row.displayName).toBe('Ann Lee');
    });

    it.each([null, '', '   '])(
      'stores no display name for %j',
      async (displayName) => {
        const res = await signUp({ ...credentials, displayName }).expect(201);

        expect(res.body.displayName).toBeNull();
      },
    );

    it('rejects an email that is already registered, whatever its case', async () => {
      await signUp().expect(201);

      const res = await signUp({
        ...credentials,
        email: ' ANN@Example.com ',
      }).expect(409);

      expect(res.body.message).toBe('Email already registered');
      const rows = await testDb.db.select().from(users);
      expect(rows).toHaveLength(1);
    });

    it.each([
      [
        'an invalid email',
        { email: 'not-an-email', password: 'long enough pass' },
      ],
      ['a short password', { email: 'bob@example.com', password: 'short' }],
      ['a missing password', { email: 'bob@example.com' }],
      [
        'a display name over 50 characters',
        {
          email: 'bob@example.com',
          password: 'long enough pass',
          displayName: 'a'.repeat(51),
        },
      ],
      [
        'a display name that is not a string',
        {
          email: 'bob@example.com',
          password: 'long enough pass',
          displayName: 42,
        },
      ],
    ])('rejects %s with 400', async (_, body) => {
      await signUp(body).expect(400);
    });

    it('does not sign the user in', async () => {
      const res = await signUp().expect(201);

      expect(res.headers['set-cookie']).toBeUndefined();
    });
  });

  describe('POST /auth/sign-in', () => {
    it('sets an HttpOnly, Secure session cookie and returns the user', async () => {
      await signUp().expect(201);

      const res = await signIn({
        ...credentials,
        email: 'Ann@Example.com',
      }).expect(200);

      expect(res.body).toMatchObject({ email: 'ann@example.com' });
      expect(res.body).not.toHaveProperty('passwordHash');
      const setCookie = ([] as string[]).concat(res.headers['set-cookie']);
      expect(setCookie.join()).toMatch(/__Host-sid=[^;]+;.*HttpOnly/i);
      expect(setCookie.join()).toMatch(/Secure/i);
    });

    it('answers a wrong password and an unknown email identically, with 401', async () => {
      await signUp().expect(201);

      const wrongPassword = await signIn({
        ...credentials,
        password: 'wrong password',
      }).expect(401);
      const unknownEmail = await signIn({
        ...credentials,
        email: 'nobody@example.com',
      }).expect(401);

      expect(wrongPassword.body).toEqual(unknownEmail.body);
      expect(wrongPassword.body.message).toBe('Invalid email or password');
      expect(wrongPassword.headers['set-cookie']).toBeUndefined();
      expect(unknownEmail.headers['set-cookie']).toBeUndefined();
    });

    it('checks a password hash even when the email is unknown (timing-safe)', async () => {
      const verify = vi.spyOn(app.get(PasswordHasher), 'verify');

      await signIn({ ...credentials, email: 'nobody@example.com' }).expect(401);

      expect(verify).toHaveBeenCalledWith(credentials.password, undefined);
    });
  });

  describe('GET /auth/me', () => {
    it('returns the signed-in user', async () => {
      const cookie = await signedIn();

      const res = await me(cookie).expect(200);

      expect(res.body).toEqual({
        id: expect.any(String),
        email: 'ann@example.com',
        displayName: null,
        createdAt: expect.any(String),
      });
    });

    it('answers 401 without a session', async () => {
      await me().expect(401);
    });

    it('answers 401 with an unknown session cookie', async () => {
      await me('__Host-sid=made-up-token').expect(401);
    });
  });

  describe('POST /auth/sign-out', () => {
    it('ends the session: the cookie is cleared and no longer signs in', async () => {
      const cookie = await signedIn();

      const res = await request(app.getHttpServer())
        .post('/auth/sign-out')
        .set('Cookie', cookie)
        .expect(204);

      expect(([] as string[]).concat(res.headers['set-cookie']).join()).toMatch(
        /__Host-sid=;|Max-Age=0|Expires=Thu, 01 Jan 1970/i,
      );
      await me(cookie).expect(401);
      await expect(testDb.db.select().from(sessions)).resolves.toEqual([]);
    });

    it('answers 401 without a session', async () => {
      await request(app.getHttpServer()).post('/auth/sign-out').expect(401);
    });
  });

  describe('sessions', () => {
    it('persist across app restarts', async () => {
      const cookie = await signedIn();

      await app.close();
      app = await startApp();

      const res = await me(cookie).expect(200);
      expect(res.body).toMatchObject({ email: 'ann@example.com' });
    });

    it('are kept in the database, so the app starts in production', async () => {
      // @nestjs/authentication refuses to start in production on an
      // in-memory session store.
      await app.close();
      vi.stubEnv('NODE_ENV', 'production');
      try {
        app = await startApp();
      } finally {
        vi.unstubAllEnvs();
      }

      const cookie = await signedIn();
      await me(cookie).expect(200);
    });

    it('are stored as a hash of the cookie, never the cookie itself', async () => {
      const cookie = await signedIn();
      const token = cookie.split('=')[1];

      const rows = await testDb.db.select().from(sessions);

      expect(rows).toHaveLength(1);
      expect(rows[0].id).not.toBe(token);
    });

    it('end when the user is deleted', async () => {
      const cookie = await signedIn();

      await testDb.db.delete(users);

      await me(cookie).expect(401);
    });
  });
});
