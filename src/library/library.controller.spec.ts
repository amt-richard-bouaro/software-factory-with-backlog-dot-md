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
import { playlists, savedPlaylists, users } from '../db/schema.js';
import { hashShareToken } from '../share-links/share-link-token.js';

describe('Library (HTTP)', () => {
  let testDb: TestDatabase;
  let app: INestApplication<App>;
  let ann: { id: string; cookie: string };
  let bob: { id: string; cookie: string };
  let cat: { id: string; cookie: string };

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
    ann = await signedIn('ann@example.com', 'Ann Lee');
    bob = await signedIn('bob@example.com');
    cat = await signedIn('cat@example.com');
  });

  afterEach(async () => {
    await app.close();
    await testDb.close();
  });

  /** Signs a new user up and in: their id and session cookie. */
  async function signedIn(email: string, displayName?: string) {
    const password = 'correct horse battery';
    const server = app.getHttpServer();
    const { body } = await request(server)
      .post('/auth/sign-up')
      .send({ email, password, displayName })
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
    method: 'get' | 'post' | 'patch' | 'delete',
    path: string,
    as?: { cookie: string },
  ) {
    const req = request(app.getHttpServer())[method](path);
    return as ? req.set('Cookie', as.cookie) : req;
  }

  async function createPlaylist(
    as: { cookie: string },
    body: object = { name: 'Road trip', description: 'For the long drive' },
  ) {
    const res = await call('post', '/playlists', as).send(body).expect(201);
    return res.body as { id: string; createdAt: string };
  }

  /** Shares the playlist as its owner: the token in the link. */
  async function share(playlistId: string, as: { cookie: string }) {
    const res = await call('post', `/playlists/${playlistId}/share-link`, as)
      .send()
      .expect(201);
    const url = res.body.url as string;
    return url.slice(url.lastIndexOf('/') + 1);
  }

  const revoke = (playlistId: string, as: { cookie: string }) =>
    call('delete', `/playlists/${playlistId}/share-link`, as).expect(204);

  const save = (token: string, as?: { cookie: string }) =>
    call('post', '/library/saved', as).send({ token });

  async function library(as: { cookie: string }) {
    const res = await call('get', '/library', as).expect(200);
    return res.body as Array<{ id: string; owned: boolean }>;
  }

  const missingId = '00000000-0000-4000-8000-000000000000';

  /** Ann's playlist, shared, with one track: its id and link token. */
  async function annSharesAPlaylist() {
    const playlist = await createPlaylist(ann);
    await call('post', `/playlists/${playlist.id}/tracks`, ann)
      .send({
        title: 'First',
        artist: 'Someone',
        durationSeconds: 200,
        externalUrl: 'https://example.com/track',
      })
      .expect(201);
    return { id: playlist.id, token: await share(playlist.id, ann) };
  }

  describe('POST /library/saved', () => {
    it("saves someone else's shared playlist, marked as not owned", async () => {
      const shared = await annSharesAPlaylist();

      const res = await save(shared.token, bob).expect(201);

      expect(res.body).toEqual({
        id: shared.id,
        name: 'Road trip',
        description: 'For the long drive',
        owned: false,
        owner: { displayName: 'Ann Lee' },
        addedAt: expect.any(String),
      });
      // Follows the original: a reference, not a copy.
      expect(await testDb.db.select().from(playlists)).toHaveLength(1);
      expect(await testDb.db.select().from(savedPlaylists)).toEqual([
        {
          userId: bob.id,
          playlistId: shared.id,
          tokenHash: hashShareToken(shared.token),
          createdAt: expect.any(Date),
        },
      ]);
    });

    it('accepts the same playlist again, keeping one entry', async () => {
      const shared = await annSharesAPlaylist();
      const first = await save(shared.token, bob).expect(201);

      const again = await save(shared.token, bob).expect(201);

      expect(again.body).toEqual(first.body);
      expect(await library(bob)).toHaveLength(1);
    });

    it('answers 409 to the owner, whose library has it already', async () => {
      const shared = await annSharesAPlaylist();

      await save(shared.token, ann).expect(409);

      expect(await testDb.db.select().from(savedPlaylists)).toEqual([]);
    });

    it.each(['not-a-token', 'a'.repeat(43)])(
      'answers 404 for the unknown token %j',
      async (token) => {
        await annSharesAPlaylist();

        await save(token, bob).expect(404);
      },
    );

    it('answers 404 for a revoked link', async () => {
      const shared = await annSharesAPlaylist();
      await revoke(shared.id, ann);

      await save(shared.token, bob).expect(404);
      expect(await testDb.db.select().from(savedPlaylists)).toEqual([]);
    });

    it.each([{}, { token: '' }, { token: 42 }])(
      'answers 400 for the body %j',
      async (body) => {
        await call('post', '/library/saved', bob).send(body).expect(400);
      },
    );

    it('answers 401 to an anonymous caller', async () => {
      const shared = await annSharesAPlaylist();

      await save(shared.token).expect(401);
      expect(await testDb.db.select().from(savedPlaylists)).toEqual([]);
    });
  });

  describe('GET /library', () => {
    it('lists own and saved playlists, newest first, marked owned or not', async () => {
      const shared = await annSharesAPlaylist();
      const older = await createPlaylist(bob, { name: 'Older' });
      await save(shared.token, bob).expect(201);
      const newer = await createPlaylist(bob, { name: 'Newer' });

      const res = await call('get', '/library', bob)
        .expect(200)
        .expect('Cache-Control', 'no-store');

      expect(res.body).toEqual([
        {
          id: newer.id,
          name: 'Newer',
          description: null,
          owned: true,
          owner: { displayName: null },
          addedAt: newer.createdAt,
        },
        {
          id: shared.id,
          name: 'Road trip',
          description: 'For the long drive',
          owned: false,
          owner: { displayName: 'Ann Lee' },
          addedAt: expect.any(String),
        },
        {
          id: older.id,
          name: 'Older',
          description: null,
          owned: true,
          owner: { displayName: null },
          addedAt: older.createdAt,
        },
      ]);
      // Nothing private about the owner.
      expect(JSON.stringify(res.body)).not.toContain('ann@example.com');
      expect(JSON.stringify(res.body)).not.toContain(ann.id);
    });

    it("shows only the caller's own entries", async () => {
      const shared = await annSharesAPlaylist();
      await save(shared.token, bob).expect(201);

      expect(await library(cat)).toEqual([]);
      expect(await library(ann)).toEqual([
        expect.objectContaining({ id: shared.id, owned: true }),
      ]);
    });

    it('follows the original: changes show in the saved entry', async () => {
      const shared = await annSharesAPlaylist();
      await save(shared.token, bob).expect(201);

      await call('patch', `/playlists/${shared.id}`, ann)
        .send({ name: 'Renamed' })
        .expect(200);

      expect(await library(bob)).toEqual([
        expect.objectContaining({ id: shared.id, name: 'Renamed' }),
      ]);
    });

    it('answers 401 to an anonymous caller', async () => {
      await call('get', '/library').expect(401);
    });
  });

  describe('GET /library/saved/:id', () => {
    it('shows the saved playlist as it is now, read-only', async () => {
      const shared = await annSharesAPlaylist();
      await save(shared.token, bob).expect(201);
      await call('patch', `/playlists/${shared.id}`, ann)
        .send({ description: 'Changed' })
        .expect(200);

      const res = await call('get', `/library/saved/${shared.id}`, bob)
        .expect(200)
        .expect('Cache-Control', 'no-store');

      expect(res.body).toEqual({
        name: 'Road trip',
        description: 'Changed',
        owner: { displayName: 'Ann Lee' },
        tracks: [
          {
            position: 0,
            title: 'First',
            artist: 'Someone',
            album: null,
            durationSeconds: 200,
            externalUrl: 'https://example.com/track',
          },
        ],
      });
    });

    it('gives no other rights over the original', async () => {
      const shared = await annSharesAPlaylist();
      await save(shared.token, bob).expect(201);

      await call('get', `/playlists/${shared.id}`, bob).expect(404);
      await call('patch', `/playlists/${shared.id}`, bob)
        .send({ name: 'Mine now' })
        .expect(404);
      await call('delete', `/playlists/${shared.id}`, bob).expect(404);
      await call('post', `/playlists/${shared.id}/share-link`, bob)
        .send()
        .expect(404);
    });

    it('answers 404 for a playlist someone else saved', async () => {
      const shared = await annSharesAPlaylist();
      await save(shared.token, bob).expect(201);

      await call('get', `/library/saved/${shared.id}`, cat).expect(404);
    });

    it("answers 404 for the caller's own playlist, which isn't saved", async () => {
      const shared = await annSharesAPlaylist();

      await call('get', `/library/saved/${shared.id}`, ann).expect(404);
    });

    it.each([
      ['an unknown playlist', missingId],
      ['an id that is not a UUID', 'not-a-uuid'],
    ])('answers 404 for %s', async (_, id) => {
      await call('get', `/library/saved/${id}`, bob).expect(404);
    });

    it('answers 401 to an anonymous caller', async () => {
      const shared = await annSharesAPlaylist();
      await save(shared.token, bob).expect(201);

      await call('get', `/library/saved/${shared.id}`).expect(401);
    });
  });

  describe('DELETE /library/saved/:id', () => {
    it('removes the playlist from the library only', async () => {
      const shared = await annSharesAPlaylist();
      await save(shared.token, bob).expect(201);
      await save(shared.token, cat).expect(201);

      await call('delete', `/library/saved/${shared.id}`, bob).expect(204);

      expect(await library(bob)).toEqual([]);
      expect(await library(cat)).toHaveLength(1);
      await call('get', `/shared/${shared.token}`).expect(200);
    });

    it.each([missingId, 'not-a-uuid'])(
      'answers 204 for %s, which is not saved',
      async (id) => {
        await call('delete', `/library/saved/${id}`, bob).expect(204);
      },
    );

    it("can't remove the caller's own playlist", async () => {
      const playlist = await createPlaylist(bob);

      await call('delete', `/library/saved/${playlist.id}`, bob).expect(204);

      expect(await library(bob)).toEqual([
        expect.objectContaining({ id: playlist.id, owned: true }),
      ]);
    });

    it('answers 401 to an anonymous caller', async () => {
      await call('delete', `/library/saved/${missingId}`).expect(401);
    });
  });

  describe('when the owner revokes or replaces the link', () => {
    it('revoking removes the playlist from every library', async () => {
      const shared = await annSharesAPlaylist();
      await save(shared.token, bob).expect(201);
      await save(shared.token, cat).expect(201);

      await revoke(shared.id, ann);

      expect(await library(bob)).toEqual([]);
      expect(await library(cat)).toEqual([]);
      await call('get', `/library/saved/${shared.id}`, bob).expect(404);
      expect(await testDb.db.select().from(savedPlaylists)).toEqual([]);
      // The owner keeps it.
      expect(await library(ann)).toHaveLength(1);
    });

    it('replacing the link removes it too, like any old link', async () => {
      const shared = await annSharesAPlaylist();
      await save(shared.token, bob).expect(201);

      await share(shared.id, ann);

      expect(await library(bob)).toEqual([]);
      await call('get', `/library/saved/${shared.id}`, bob).expect(404);
      expect(await testDb.db.select().from(savedPlaylists)).toEqual([]);
    });

    it('sharing again does not bring it back; saving the new link does', async () => {
      const shared = await annSharesAPlaylist();
      await save(shared.token, bob).expect(201);
      await revoke(shared.id, ann);

      const fresh = await share(shared.id, ann);
      expect(await library(bob)).toEqual([]);

      await save(fresh, bob).expect(201);
      expect(await library(bob)).toEqual([
        expect.objectContaining({ id: shared.id, owned: false }),
      ]);
    });

    it('a row left over from the old link grants nothing', async () => {
      // E.g. a save that raced the revocation.
      const shared = await annSharesAPlaylist();
      await save(shared.token, bob).expect(201);
      await share(shared.id, ann);
      await testDb.db.insert(savedPlaylists).values({
        userId: bob.id,
        playlistId: shared.id,
        tokenHash: hashShareToken(shared.token),
      });

      expect(await library(bob)).toEqual([]);
      await call('get', `/library/saved/${shared.id}`, bob).expect(404);
    });
  });

  it('drops the saved entry with the playlist', async () => {
    const shared = await annSharesAPlaylist();
    await save(shared.token, bob).expect(201);

    await call('delete', `/playlists/${shared.id}`, ann).expect(204);

    expect(await library(bob)).toEqual([]);
    expect(await testDb.db.select().from(savedPlaylists)).toEqual([]);
  });

  it("drops the saved entry with the saver's account", async () => {
    const shared = await annSharesAPlaylist();
    await save(shared.token, bob).expect(201);

    await testDb.db.delete(users).where(eq(users.id, bob.id));

    expect(await testDb.db.select().from(savedPlaylists)).toEqual([]);
    await call('get', `/shared/${shared.token}`).expect(200);
  });
});
