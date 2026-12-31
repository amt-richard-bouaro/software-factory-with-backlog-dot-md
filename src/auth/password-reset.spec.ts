import type { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { InMemoryMailTransport, MailTransport } from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  createTestDatabase,
  type TestDatabase,
} from '../../test/utils/test-database.js';
import { AppModule } from '../app.module.js';
import { emailTokens, sessions } from '../db/schema.js';
import { PasswordResetMailer } from './password-reset.handler.js';

describe('Password reset (HTTP)', () => {
  let testDb: TestDatabase;
  let app: INestApplication<App>;
  let mailbox: InMemoryMailTransport;

  const credentials = {
    email: 'ann@example.com',
    password: 'correct horse battery',
  };
  const newPassword = 'a brand new passphrase';

  beforeEach(async () => {
    testDb = await createTestDatabase();
    mailbox = new InMemoryMailTransport();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(getDrizzleToken())
      .useValue(testDb.db)
      // The default scrypt cost takes ~0.3 s per hash.
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .overrideProvider(MailTransport)
      .useValue(mailbox)
      .compile();
    app = moduleRef.createNestApplication<INestApplication<App>>();
    await app.init();
    await request(app.getHttpServer())
      .post('/auth/sign-up')
      .send(credentials)
      .expect(201);
  });

  afterEach(async () => {
    await app.close();
    await testDb.close();
  });

  const http = () => request(app.getHttpServer());

  function requestReset(email: string) {
    return http().post('/auth/password-reset').send({ email });
  }

  function confirm(token: string, password = newPassword) {
    return http()
      .post('/auth/password-reset/confirm')
      .send({ token, password });
  }

  function signIn(password: string) {
    return http()
      .post('/auth/sign-in')
      .send({ email: credentials.email, password });
  }

  /** Asks for a reset link and returns its token, once the mail is sent. */
  async function resetToken(): Promise<string> {
    const before = mailbox.mails.length;
    await requestReset(credentials.email).expect(202);
    await vi.waitFor(() => expect(mailbox.mails.length).toBe(before + 1));
    const mail = mailbox.assertSent({ to: credentials.email });
    const token = mail.link('/reset-password').searchParams.get('token');
    if (!token) throw new Error('no token in the reset link');
    return token;
  }

  /** Waits until the request in flight has looked the account up and finished. */
  async function settled(findUser: ReturnType<typeof vi.spyOn>) {
    await vi.waitFor(() => expect(findUser).toHaveBeenCalled());
    await findUser.mock.results.at(-1)?.value;
    // Let send() (if any) run after the lookup.
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  describe('POST /auth/password-reset', () => {
    it('answers a registered and an unknown address identically, with 202', async () => {
      const registered = await requestReset(credentials.email).expect(202);
      const unknown = await requestReset('nobody@example.com').expect(202);

      expect(registered.body).toEqual(unknown.body);
      expect(registered.text).toBe(unknown.text);
      expect(registered.headers['set-cookie']).toBeUndefined();
      expect(unknown.headers['set-cookie']).toBeUndefined();
    });

    it('answers before the account is looked up, so timing reveals nothing', async () => {
      let finishLookup!: () => void;
      const lookupDone = new Promise<void>((resolve) => {
        finishLookup = resolve;
      });
      const mailer = app.get(PasswordResetMailer);
      const findUser = mailer.findUser.bind(mailer);
      vi.spyOn(mailer, 'findUser').mockImplementation(async (email) => {
        await lookupDone;
        return findUser(email);
      });

      await requestReset(credentials.email).expect(202);

      // The answer came back while the lookup was still blocked.
      mailbox.assertNotSent();
      finishLookup();
      await vi.waitFor(() => mailbox.assertSent({ to: credentials.email }));
    });

    it("emails a reset link to the account's stored address", async () => {
      await requestReset(' ANN@Example.com ').expect(202);

      const mail = await vi.waitFor(() =>
        mailbox.assertSent({ to: 'ann@example.com' }),
      );
      expect(mail.subject).toBe('Reset your Playlist Share password');
      const link = mail.link('/reset-password');
      expect(link.origin + link.pathname).toBe(
        'http://localhost:3000/reset-password',
      );
      expect(link.searchParams.get('token')).toMatch(/^[\w-]{43}$/);
      expect(mail.text).toContain(link.href);
      expect(mail.text).toMatch(/works once, within the next 60 minutes/);
    });

    it('sends nothing for an unknown address', async () => {
      const findUser = vi.spyOn(app.get(PasswordResetMailer), 'findUser');

      await requestReset('nobody@example.com').expect(202);

      await settled(findUser);
      mailbox.assertNotSent();
    });

    it('stores only a hash of the token', async () => {
      const token = await resetToken();

      const rows = await testDb.db.select().from(emailTokens);

      expect(rows).toHaveLength(1);
      expect(rows[0].id).not.toBe(token);
      expect(JSON.stringify(rows)).not.toContain(token);
    });

    it('rejects a malformed address with 400', async () => {
      await requestReset('not-an-email').expect(400);
    });
  });

  describe('POST /auth/password-reset/confirm', () => {
    it('sets the new password: the old one stops working', async () => {
      const token = await resetToken();

      await confirm(token).expect(204);

      await signIn(credentials.password).expect(401);
      await signIn(newPassword).expect(200);
    });

    it("ends every one of the user's sessions", async () => {
      const cookies = await Promise.all(
        [1, 2].map(async () => {
          const res = await signIn(credentials.password).expect(200);
          const setCookie = ([] as string[]).concat(res.headers['set-cookie']);
          return setCookie[0].split(';')[0];
        }),
      );
      const token = await resetToken();

      await confirm(token).expect(204);

      for (const cookie of cookies) {
        await http().get('/auth/me').set('Cookie', cookie).expect(401);
      }
      await expect(testDb.db.select().from(sessions)).resolves.toEqual([]);
    });

    it('works once: a used link is refused', async () => {
      const token = await resetToken();
      await confirm(token).expect(204);

      const res = await confirm(token, 'yet another password').expect(400);

      expect(res.body.message).toBe(
        'This reset link is invalid or has expired',
      );
      await signIn(newPassword).expect(200);
    });

    it('refuses an expired link, and leaves the password as it was', async () => {
      const token = await resetToken();
      await testDb.db
        .update(emailTokens)
        .set({ expiresAt: new Date(Date.now() - 1_000) });

      const res = await confirm(token).expect(400);

      expect(res.body.message).toBe(
        'This reset link is invalid or has expired',
      );
      await signIn(credentials.password).expect(200);
    });

    it('expires links after an hour', async () => {
      await resetToken();

      const [row] = await testDb.db.select().from(emailTokens);

      expect(row.expiresAt.getTime() - row.createdAt.getTime()).toBe(
        60 * 60 * 1000,
      );
    });

    it('refuses the other outstanding links once one is used', async () => {
      const first = await resetToken();
      const second = await resetToken();

      await confirm(second).expect(204);

      await confirm(first, 'yet another password').expect(400);
      await signIn(newPassword).expect(200);
    });

    it('refuses an unknown token with 400', async () => {
      const res = await confirm('made-up-token').expect(400);

      expect(res.body.message).toBe(
        'This reset link is invalid or has expired',
      );
    });

    it('rejects a too-short password with 400, without spending the link', async () => {
      const token = await resetToken();

      await confirm(token, 'short').expect(400);

      await confirm(token).expect(204);
    });
  });

  describe('GET /reset-password', () => {
    it('serves the form, uncached, without spending the link', async () => {
      const token = await resetToken();

      const res = await http()
        .get('/reset-password')
        .query({ token })
        .expect(200)
        .expect('Content-Type', /text\/html/);

      expect(res.text).toContain('<form id="form">');
      expect(res.text).not.toContain(token);
      expect(res.headers['cache-control']).toBe('no-store');
      expect(res.headers['referrer-policy']).toBe('no-referrer');
      expect(res.headers['content-security-policy']).toMatch(
        /default-src 'none'.*script-src 'sha256-/,
      );
      await confirm(token).expect(204);
    });
  });
});
