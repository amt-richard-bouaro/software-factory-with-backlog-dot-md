import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Injectable,
  NotFoundException,
  Param,
  Patch,
  type INestApplication,
} from '@nestjs/common';
import {
  AuthenticationContext,
  PasswordHasher,
  Public,
} from '@nestjs/authentication';
import { AuthorizationService, Can } from '@nestjs/authorization';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  createTestDatabase,
  type TestDatabase,
} from '../../test/utils/test-database.js';
import { AppModule } from '../app.module.js';
import { PlaylistPolicy, type OwnedPlaylist } from './playlist.policy.js';

/** Stands in for the playlists table, which arrives with the playlist endpoints. */
@Injectable()
class FakePlaylists {
  readonly rows = new Map<string, OwnedPlaylist>();
}

/**
 * Routes shaped like the real playlist endpoints will be: any signed-in user
 * reaches the handler, which loads the playlist (404 first) and asks
 * `PlaylistPolicy` (403 when it refuses).
 */
@Controller('probe')
class ProbeController {
  constructor(
    private readonly playlists: FakePlaylists,
    private readonly authorization: AuthorizationService,
    private readonly context: AuthenticationContext,
  ) {}

  private async load(id: string, ability: 'update' | 'delete') {
    const user = this.context.requireUser();
    const playlist = this.playlists.rows.get(id);
    if (!playlist) throw new NotFoundException();
    await this.authorization.authorize(PlaylistPolicy, ability, user, playlist);
  }

  @Can.Anyone()
  @Patch('playlists/:id')
  @HttpCode(204)
  async update(@Param('id') id: string): Promise<void> {
    await this.load(id, 'update');
  }

  @Can.Anyone()
  @Delete('playlists/:id')
  @HttpCode(204)
  async remove(@Param('id') id: string): Promise<void> {
    await this.load(id, 'delete');
  }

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
  let playlists: FakePlaylists;

  beforeEach(async () => {
    testDb = await createTestDatabase();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProbeController],
      providers: [FakePlaylists],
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
    playlists = app.get(FakePlaylists);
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

  function call(
    method: 'patch' | 'delete' | 'get',
    path: string,
    cookie?: string,
  ) {
    const req = request(app.getHttpServer())[method](path);
    return cookie ? req.set('Cookie', cookie) : req;
  }

  describe.each([
    ['update', 'patch'],
    ['delete', 'delete'],
  ] as const)('%s a playlist', (_, method) => {
    let owner: { id: string; cookie: string };
    let other: { id: string; cookie: string };

    beforeEach(async () => {
      owner = await signedIn('owner@example.com');
      other = await signedIn('other@example.com');
      playlists.rows.set('p1', { ownerId: owner.id });
    });

    it('is allowed for the owner', async () => {
      await call(method, '/probe/playlists/p1', owner.cookie).expect(204);
    });

    it('answers 403 to another signed-in user', async () => {
      const res = await call(
        method,
        '/probe/playlists/p1',
        other.cookie,
      ).expect(403);
      expect(res.body).toMatchObject({ statusCode: 403 });
    });

    it('answers 401 to an anonymous caller', async () => {
      const res = await call(method, '/probe/playlists/p1').expect(401);
      expect(res.body).toMatchObject({ statusCode: 401 });
    });

    it('answers 404 for a playlist that does not exist, before any policy', async () => {
      await call(method, '/probe/playlists/missing', other.cookie).expect(404);
    });
  });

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
