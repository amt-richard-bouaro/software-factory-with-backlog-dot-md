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
import { playlists, users } from '../db/schema.js';
import { PlaylistPolicy } from './playlist.policy.js';

describe('Playlists (HTTP)', () => {
  let testDb: TestDatabase;
  let app: INestApplication<App>;
  let ann: { id: string; cookie: string };
  let bob: { id: string; cookie: string };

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
    ann = await signedIn('ann@example.com');
    bob = await signedIn('bob@example.com');
  });

  afterEach(async () => {
    vi.restoreAllMocks();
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
    method: 'get' | 'post' | 'patch' | 'delete',
    path: string,
    as?: { cookie: string },
  ) {
    const req = request(app.getHttpServer())[method](path);
    return as ? req.set('Cookie', as.cookie) : req;
  }

  async function createPlaylist(
    as: { cookie: string },
    body: object = { name: 'Road trip' },
  ) {
    const res = await call('post', '/playlists', as).send(body).expect(201);
    return res.body as {
      id: string;
      name: string;
      createdAt: string;
      updatedAt: string;
    };
  }

  const missingId = '00000000-0000-4000-8000-000000000000';

  describe('POST /playlists', () => {
    it('creates a private playlist owned by the caller', async () => {
      const res = await call('post', '/playlists', ann)
        .send({ name: '  Road trip ', description: 'Songs for the car' })
        .expect(201);

      expect(res.body).toEqual({
        id: expect.any(String),
        ownerId: ann.id,
        name: 'Road trip',
        description: 'Songs for the car',
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      });
      const [row] = await testDb.db
        .select()
        .from(playlists)
        .where(eq(playlists.id, res.body.id));
      expect(row).toMatchObject({ ownerId: ann.id, name: 'Road trip' });
      // Private: nobody else can see it.
      await call('get', `/playlists/${res.body.id}`, bob).expect(404);
    });

    it('defaults the description to null', async () => {
      const playlist = await createPlaylist(ann, { name: 'Focus' });

      expect(playlist).toMatchObject({ name: 'Focus', description: null });
    });

    it('ignores an ownerId in the body', async () => {
      const playlist = await createPlaylist(ann, {
        name: 'Mine',
        ownerId: bob.id,
      });

      expect(playlist).toMatchObject({ ownerId: ann.id });
    });

    it.each([
      ['no name', {}],
      ['an empty name', { name: '' }],
      ['a blank name', { name: '   ' }],
      ['a name over 100 characters', { name: 'a'.repeat(101) }],
      ['a name that is not a string', { name: 42 }],
      [
        'a description over 1000 characters',
        { name: 'Ok', description: 'a'.repeat(1001) },
      ],
    ])('answers 400 to %s', async (_, body) => {
      const res = await call('post', '/playlists', ann).send(body).expect(400);

      expect(res.body).toMatchObject({ statusCode: 400 });
      expect(await testDb.db.select().from(playlists)).toEqual([]);
    });

    it('accepts a name of exactly 100 characters', async () => {
      await createPlaylist(ann, { name: 'a'.repeat(100) });
    });

    it('answers 401 to an anonymous caller', async () => {
      await call('post', '/playlists').send({ name: 'Nope' }).expect(401);
    });
  });

  describe('GET /playlists', () => {
    it("lists only the caller's playlists, newest first", async () => {
      const first = await createPlaylist(ann, { name: 'First' });
      const second = await createPlaylist(ann, { name: 'Second' });
      await createPlaylist(bob, { name: "Bob's" });

      const res = await call('get', '/playlists', ann).expect(200);

      expect(res.body.map((p: { id: string }) => p.id)).toEqual([
        second.id,
        first.id,
      ]);
    });

    it('is empty for a user with no playlists', async () => {
      await createPlaylist(ann);

      await call('get', '/playlists', bob).expect(200, []);
    });

    it('answers 401 to an anonymous caller', async () => {
      await call('get', '/playlists').expect(401);
    });
  });

  describe('GET /playlists/:id', () => {
    it('returns the playlist to its owner', async () => {
      const playlist = await createPlaylist(ann);

      const res = await call('get', `/playlists/${playlist.id}`, ann).expect(
        200,
      );

      expect(res.body).toEqual({ ...playlist, tracks: [] });
    });

    it.each([
      ["another user's playlist", (annsId: string) => annsId],
      ['an unknown id', () => missingId],
      ['an id that is not a UUID', () => 'not-a-uuid'],
    ])('answers 404 for %s', async (_, idFor) => {
      const playlist = await createPlaylist(ann);
      const target = idFor(playlist.id);

      const res = await call('get', `/playlists/${target}`, bob).expect(404);

      expect(res.body).toMatchObject({ statusCode: 404 });
    });

    it('answers 401 to an anonymous caller', async () => {
      const playlist = await createPlaylist(ann);

      await call('get', `/playlists/${playlist.id}`).expect(401);
    });
  });

  describe('PATCH /playlists/:id', () => {
    it('renames the playlist for its owner', async () => {
      const playlist = await createPlaylist(ann, {
        name: 'Old',
        description: 'Kept',
      });

      const res = await call('patch', `/playlists/${playlist.id}`, ann)
        .send({ name: ' New ' })
        .expect(200);

      expect(res.body).toMatchObject({
        id: playlist.id,
        name: 'New',
        description: 'Kept',
      });
      await call('get', `/playlists/${playlist.id}`, ann).expect(200, {
        ...res.body,
        tracks: [],
      });
    });

    it('moves updatedAt forward', async () => {
      const playlist = await createPlaylist(ann);
      const before = new Date(playlist.updatedAt);

      const res = await call('patch', `/playlists/${playlist.id}`, ann)
        .send({ name: 'Renamed' })
        .expect(200);

      expect(new Date(res.body.updatedAt).getTime()).toBeGreaterThanOrEqual(
        before.getTime(),
      );
      expect(res.body.createdAt).toBe(playlist.createdAt);
    });

    it('changes or clears the description', async () => {
      const playlist = await createPlaylist(ann);

      await call('patch', `/playlists/${playlist.id}`, ann)
        .send({ description: 'Now with words' })
        .expect(200)
        .expect((res) => expect(res.body.description).toBe('Now with words'));
      await call('patch', `/playlists/${playlist.id}`, ann)
        .send({ description: null })
        .expect(200)
        .expect((res) => expect(res.body.description).toBeNull());
    });

    it.each([
      ['an empty body', {}],
      ['an empty name', { name: '' }],
      ['a null name', { name: null }],
      ['a name over 100 characters', { name: 'a'.repeat(101) }],
      ['a description over 1000 characters', { description: 'a'.repeat(1001) }],
    ])('answers 400 to %s', async (_, body) => {
      const playlist = await createPlaylist(ann);

      await call('patch', `/playlists/${playlist.id}`, ann)
        .send(body)
        .expect(400);
      await call('get', `/playlists/${playlist.id}`, ann).expect(200, {
        ...playlist,
        tracks: [],
      });
    });

    it('answers 404 to another user, and leaves the playlist as it was', async () => {
      const playlist = await createPlaylist(ann);

      await call('patch', `/playlists/${playlist.id}`, bob)
        .send({ name: 'Hijacked' })
        .expect(404);

      await call('get', `/playlists/${playlist.id}`, ann).expect(200, {
        ...playlist,
        tracks: [],
      });
    });

    it('answers 404 for an unknown playlist', async () => {
      await call('patch', `/playlists/${missingId}`, ann)
        .send({ name: 'New' })
        .expect(404);
    });

    it('answers 401 to an anonymous caller', async () => {
      const playlist = await createPlaylist(ann);

      await call('patch', `/playlists/${playlist.id}`)
        .send({ name: 'New' })
        .expect(401);
    });
  });

  describe('DELETE /playlists/:id', () => {
    it('deletes the playlist for its owner', async () => {
      const playlist = await createPlaylist(ann);

      await call('delete', `/playlists/${playlist.id}`, ann).expect(204);

      await call('get', `/playlists/${playlist.id}`, ann).expect(404);
      await call('get', '/playlists', ann).expect(200, []);
    });

    it('answers 404 to another user, and keeps the playlist', async () => {
      const playlist = await createPlaylist(ann);

      await call('delete', `/playlists/${playlist.id}`, bob).expect(404);

      await call('get', `/playlists/${playlist.id}`, ann).expect(200);
    });

    it('answers 404 for an unknown or already deleted playlist', async () => {
      const playlist = await createPlaylist(ann);
      await call('delete', `/playlists/${playlist.id}`, ann).expect(204);

      await call('delete', `/playlists/${playlist.id}`, ann).expect(404);
      await call('delete', `/playlists/${missingId}`, ann).expect(404);
    });

    it('answers 401 to an anonymous caller', async () => {
      const playlist = await createPlaylist(ann);

      await call('delete', `/playlists/${playlist.id}`).expect(401);
    });
  });

  describe('a user who may view but not change a playlist', () => {
    // No such user exists yet: share links and invites will add them. Until
    // then, let `view` allow everyone to reach the update/delete checks.
    beforeEach(() => {
      vi.spyOn(app.get(PlaylistPolicy), 'view').mockReturnValue(true);
    });

    it('can read it', async () => {
      const playlist = await createPlaylist(ann);

      await call('get', `/playlists/${playlist.id}`, bob).expect(200, {
        ...playlist,
        tracks: [],
      });
    });

    it('gets 403 on PATCH and DELETE', async () => {
      const playlist = await createPlaylist(ann);

      await call('patch', `/playlists/${playlist.id}`, bob)
        .send({ name: 'Hijacked' })
        .expect(403);
      await call('delete', `/playlists/${playlist.id}`, bob).expect(403);

      await call('get', `/playlists/${playlist.id}`, ann).expect(200, {
        ...playlist,
        tracks: [],
      });
    });

    it('does not see it in their own list', async () => {
      await createPlaylist(ann);

      await call('get', '/playlists', bob).expect(200, []);
    });
  });

  it("deletes a user's playlists with the user", async () => {
    await createPlaylist(ann);

    await testDb.db.delete(users).where(eq(users.id, ann.id));

    expect(await testDb.db.select().from(playlists)).toEqual([]);
  });
});
