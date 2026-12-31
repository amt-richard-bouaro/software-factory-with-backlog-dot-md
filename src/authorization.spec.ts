import { Controller, Get, type INestApplication } from '@nestjs/common';
import { PasswordHasher, Public } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  createTestDatabase,
  type TestDatabase,
} from '../test/utils/test-database.js';
import { AppModule } from './app.module.js';

/**
 * Test-only routes: one that declares no check, one that is public. The
 * playlist endpoints' record checks are covered in
 * `playlists/playlists.controller.spec.ts`.
 */
@Controller('probe')
class ProbeController {
  /** Declares no check, so the authorization guard denies it. */
  @Get('undeclared')
  undeclared(): string {
    return 'reached';
  }

  @Public()
  @Get('public')
  open(): string {
    return 'reached';
  }
}

describe('Authorization (HTTP)', () => {
  let testDb: TestDatabase;
  let app: INestApplication<App>;

  beforeEach(async () => {
    testDb = await createTestDatabase();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProbeController],
    })
      .overrideProvider(getDrizzleToken())
      .useValue(testDb.db)
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    // No logs: the guard logs an error at startup for ProbeController.undeclared,
    // which declares no check on purpose.
    app = moduleRef.createNestApplication<INestApplication<App>>({
      logger: false,
    });
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    await testDb.close();
  });

  /** Signs a new user up and in: their id and session cookie. */
  async function signedIn(email: string) {
    const password = 'correct horse battery';
    const server = app.getHttpServer();
    const { body } = await request(server)
      .post('/auth/sign-up')
      .send({ email, password })
      .expect(201);
    const res = await request(server)
      .post('/auth/sign-in')
      .send({ email, password })
      .expect(200);
    const cookie = ([] as string[])
      .concat(res.headers['set-cookie'] ?? [])
      .find((c) => c.startsWith('__Host-sid='));
    if (!cookie) throw new Error('no session cookie');
    return { id: body.id as string, cookie: cookie.split(';')[0] };
  }

  function call(method: 'get', path: string, cookie?: string) {
    const req = request(app.getHttpServer())[method](path);
    return cookie ? req.set('Cookie', cookie) : req;
  }

  describe('routes are protected by default', () => {
    it('answers 401 to a guest on a route that declares nothing', async () => {
      await call('get', '/probe/undeclared').expect(401);
    });

    it('answers 403 to a signed-in user on a route that declares nothing', async () => {
      const { cookie } = await signedIn('ann@example.com');

      await call('get', '/probe/undeclared', cookie).expect(403);
    });

    it('lets a guest reach a @Public() route', async () => {
      await call('get', '/probe/public').expect(200, 'reached');
    });

    it('keeps the app routes reachable', async () => {
      await call('get', '/').expect(200, 'Hello World!');
      const { cookie } = await signedIn('ann@example.com');
      await call('get', '/auth/me', cookie).expect(200);
      await call('get', '/auth/me').expect(401);
    });
  });
});
