import type { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import {
  createTestDatabase,
  type TestDatabase,
} from './utils/test-database.js';

/**
 * GET /shared/:token end to end: an owner signs up, builds and shares a
 * playlist through the API, and someone without an account opens the link.
 */
describe('GET /shared/:token (e2e)', () => {
  let testDb: TestDatabase;
  let app: INestApplication<App>;
  let ann: { id: string; cookie: string };

  const annEmail = 'ann.private@example.com';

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
    ann = await signedIn(annEmail, 'Ann Lee');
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
    method: 'get' | 'post' | 'delete',
    path: string,
    as?: { cookie: string },
  ) {
    const req = request(app.getHttpServer())[method](path);
    return as ? req.set('Cookie', as.cookie) : req;
  }

  /** Opens a share link as someone who isn't signed in. */
  const view = (token: string) => call('get', `/shared/${token}`);

  async function createPlaylist(
    as: { cookie: string },
    body: object = { name: 'Road trip', description: 'For the long drive' },
  ) {
    const res = await call('post', '/playlists', as).send(body).expect(201);
    return res.body as { id: string };
  }

  async function addTrack(
    playlistId: string,
    as: { cookie: string },
    track: Record<string, unknown>,
  ) {
    const res = await call('post', `/playlists/${playlistId}/tracks`, as)
      .send({
        artist: 'The Band',
        durationSeconds: 200,
        externalUrl: 'https://example.com/track',
        ...track,
      })
      .expect(201);
    return res.body as { id: string };
  }

  /** Creates a share link as `as`: the token in it. */
  async function share(playlistId: string, as: { cookie: string }) {
    const res = await call('post', `/playlists/${playlistId}/share-link`, as)
      .send()
      .expect(201);
    const url = res.body.url as string;
    return url.slice(url.lastIndexOf('/') + 1);
  }

  it('shows the playlist, its owner and its tracks in order, without an account', async () => {
    const playlist = await createPlaylist(ann);
    await addTrack(playlist.id, ann, {
      title: 'Second',
      album: 'Album',
      durationSeconds: 245,
      externalUrl: 'https://open.spotify.com/track/2',
    });
    // Inserted in front: order is by position, not by creation.
    await addTrack(playlist.id, ann, {
      title: 'First',
      artist: 'Someone',
      position: 0,
    });
    const token = await share(playlist.id, ann);

    const res = await view(token)
      .expect(200)
      .expect('Cache-Control', 'no-store');

    expect(res.headers['set-cookie']).toBeUndefined();
    expect(res.body).toEqual({
      name: 'Road trip',
      description: 'For the long drive',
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
        {
          position: 1,
          title: 'Second',
          artist: 'The Band',
          album: 'Album',
          durationSeconds: 245,
          externalUrl: 'https://open.spotify.com/track/2',
        },
      ],
    });
  });

  it('never exposes the owner email or private fields', async () => {
    const playlist = await createPlaylist(ann);
    const track = await addTrack(playlist.id, ann, { title: 'Only' });
    const token = await share(playlist.id, ann);

    const res = await view(token).expect(200);

    const raw = res.text;
    for (const secret of [annEmail, ann.id, playlist.id, track.id, token]) {
      expect(raw).not.toContain(secret);
    }
    for (const field of [
      'email',
      'ownerId',
      'id',
      'playlistId',
      'passwordHash',
      'tokenHash',
      'createdAt',
      'updatedAt',
    ]) {
      expect(raw).not.toContain(`"${field}"`);
    }
  });

  it('shows no display name, and not the email, for an owner without one', async () => {
    const bob = await signedIn('bob@example.com');
    const playlist = await createPlaylist(bob, { name: 'Empty' });
    const token = await share(playlist.id, bob);

    const res = await view(token).expect(200);

    expect(res.body).toEqual({
      name: 'Empty',
      description: null,
      owner: { displayName: null },
      tracks: [],
    });
    expect(res.text).not.toContain('bob');
  });

  it('is also open to signed-in users who do not own the playlist', async () => {
    const bob = await signedIn('bob@example.com');
    const playlist = await createPlaylist(ann);
    const token = await share(playlist.id, ann);

    const res = await call('get', `/shared/${token}`, bob).expect(200);

    expect(res.body.name).toBe('Road trip');
  });

  it('reflects changes made after the link was shared', async () => {
    const playlist = await createPlaylist(ann);
    const token = await share(playlist.id, ann);

    await request(app.getHttpServer())
      .patch(`/playlists/${playlist.id}`)
      .set('Cookie', ann.cookie)
      .send({ name: 'Renamed' })
      .expect(200);
    await addTrack(playlist.id, ann, { title: 'Late addition' });

    const res = await view(token).expect(200);

    expect(res.body.name).toBe('Renamed');
    expect(res.body.tracks).toMatchObject([{ title: 'Late addition' }]);
  });

  describe('answers 404', () => {
    it('for a revoked link', async () => {
      const playlist = await createPlaylist(ann);
      const token = await share(playlist.id, ann);
      await view(token).expect(200);

      await call('delete', `/playlists/${playlist.id}/share-link`, ann).expect(
        204,
      );

      await view(token).expect(404);
    });

    it('for a link replaced by a newer one', async () => {
      const playlist = await createPlaylist(ann);
      const old = await share(playlist.id, ann);
      const current = await share(playlist.id, ann);

      await view(old).expect(404);
      await view(current).expect(200);
    });

    it('for the link of a deleted playlist', async () => {
      const playlist = await createPlaylist(ann);
      const token = await share(playlist.id, ann);

      await call('delete', `/playlists/${playlist.id}`, ann).expect(204);

      await view(token).expect(404);
    });

    it.each([
      ['an unknown token', 'A'.repeat(43)],
      ['a malformed token', 'not-a-token'],
      ['a very long token', 'x'.repeat(2000)],
    ])('for %s, like for a revoked one', async (_, token) => {
      const playlist = await createPlaylist(ann);
      const revoked = await share(playlist.id, ann);
      await call('delete', `/playlists/${playlist.id}/share-link`, ann).expect(
        204,
      );

      const unknown = await view(token).expect(404);
      const gone = await view(revoked).expect(404);

      // Nothing tells a guessed token from one that used to work.
      expect(unknown.body).toEqual(gone.body);
    });

    it('for a playlist id in place of a token', async () => {
      const playlist = await createPlaylist(ann);
      await share(playlist.id, ann);

      await view(playlist.id).expect(404);
    });
  });
});
