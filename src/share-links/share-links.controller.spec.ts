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
import { playlists, shareLinks } from '../db/schema.js';
import { PlaylistPolicy } from '../playlists/playlist.policy.js';
import { hashShareToken } from './share-link-token.js';
import { ShareLinksRepository } from './share-links.repository.js';
import { ShareLinksService } from './share-links.service.js';

describe('Share links (HTTP)', () => {
  let testDb: TestDatabase;
  let app: INestApplication<App>;
  let shareLinksService: ShareLinksService;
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
    shareLinksService = app.get(ShareLinksService);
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
    method: 'get' | 'post' | 'delete',
    path: string,
    as?: { cookie: string },
  ) {
    const req = request(app.getHttpServer())[method](path);
    return as ? req.set('Cookie', as.cookie) : req;
  }

  async function createPlaylist(as: { cookie: string }) {
    const res = await call('post', '/playlists', as)
      .send({ name: 'Road trip' })
      .expect(201);
    return res.body as { id: string };
  }

  /** Creates a share link as `as`: the URL and the token in it. */
  async function share(playlistId: string, as: { cookie: string }) {
    const res = await call('post', `/playlists/${playlistId}/share-link`, as)
      .send()
      .expect(201);
    const url = res.body.url as string;
    return { url, token: url.slice(url.lastIndexOf('/') + 1) };
  }

  /** Whether the link's token still opens a playlist, and which. */
  const resolve = (token: string) =>
    shareLinksService.findPlaylistIdByToken(token);

  const missingId = '00000000-0000-4000-8000-000000000000';

  describe('POST /playlists/:id/share-link', () => {
    it('returns a link with a random token to the owner', async () => {
      const playlist = await createPlaylist(ann);

      const res = await call(
        'post',
        `/playlists/${playlist.id}/share-link`,
        ann,
      )
        .send()
        .expect(201)
        .expect('Cache-Control', 'no-store');

      expect(res.body).toEqual({
        url: expect.stringMatching(
          /^http:\/\/localhost:3000\/shared\/[A-Za-z0-9_-]{43}$/,
        ),
        createdAt: expect.any(String),
      });
      const token = (res.body.url as string).split('/').pop()!;
      await expect(resolve(token)).resolves.toBe(playlist.id);
    });

    it('stores only a hash of the token', async () => {
      const playlist = await createPlaylist(ann);
      const { token } = await share(playlist.id, ann);

      const rows = await testDb.db.select().from(shareLinks);

      expect(rows).toEqual([
        {
          playlistId: playlist.id,
          tokenHash: hashShareToken(token),
          createdAt: expect.any(Date),
        },
      ]);
      expect(JSON.stringify(rows)).not.toContain(token);
    });

    it('makes tokens that are not derived from the playlist id', async () => {
      const first = await createPlaylist(ann);
      const second = await createPlaylist(ann);

      const tokens = [
        (await share(first.id, ann)).token,
        (await share(first.id, ann)).token,
        (await share(second.id, ann)).token,
      ];

      // A new token every time, even for the same playlist...
      expect(new Set(tokens).size).toBe(3);
      // ...that carries nothing of the id.
      for (const token of tokens) {
        for (const id of [first.id, second.id]) {
          expect(token).not.toContain(id);
          expect(token).not.toContain(id.replaceAll('-', ''));
          expect(token).not.toContain(
            Buffer.from(id.replaceAll('-', ''), 'hex').toString('base64url'),
          );
        }
      }
    });

    it('replaces the existing link: the old one stops working', async () => {
      const playlist = await createPlaylist(ann);
      const old = await share(playlist.id, ann);

      const current = await share(playlist.id, ann);

      await expect(resolve(old.token)).resolves.toBeNull();
      await expect(resolve(current.token)).resolves.toBe(playlist.id);
      expect(await testDb.db.select().from(shareLinks)).toHaveLength(1);
    });

    it("answers 404 to another user, and keeps the owner's link", async () => {
      const playlist = await createPlaylist(ann);
      const link = await share(playlist.id, ann);

      await call('post', `/playlists/${playlist.id}/share-link`, bob)
        .send()
        .expect(404);

      await expect(resolve(link.token)).resolves.toBe(playlist.id);
      expect(await testDb.db.select().from(shareLinks)).toHaveLength(1);
    });

    it.each([
      ['an unknown playlist', missingId],
      ['an id that is not a UUID', 'not-a-uuid'],
    ])('answers 404 for %s', async (_, id) => {
      await call('post', `/playlists/${id}/share-link`, ann).send().expect(404);
    });

    it('answers 401 to an anonymous caller', async () => {
      const playlist = await createPlaylist(ann);

      await call('post', `/playlists/${playlist.id}/share-link`)
        .send()
        .expect(401);
      expect(await testDb.db.select().from(shareLinks)).toEqual([]);
    });
  });

  describe('DELETE /playlists/:id/share-link', () => {
    it('revokes the link: it stops working', async () => {
      const playlist = await createPlaylist(ann);
      const link = await share(playlist.id, ann);

      await call('delete', `/playlists/${playlist.id}/share-link`, ann).expect(
        204,
      );

      await expect(resolve(link.token)).resolves.toBeNull();
      expect(await testDb.db.select().from(shareLinks)).toEqual([]);
    });

    it('answers 204 when there is no link', async () => {
      const playlist = await createPlaylist(ann);

      await call('delete', `/playlists/${playlist.id}/share-link`, ann).expect(
        204,
      );
    });

    it('lets the owner share again after revoking, with a new token', async () => {
      const playlist = await createPlaylist(ann);
      const revoked = await share(playlist.id, ann);
      await call('delete', `/playlists/${playlist.id}/share-link`, ann).expect(
        204,
      );

      const fresh = await share(playlist.id, ann);

      expect(fresh.token).not.toBe(revoked.token);
      await expect(resolve(revoked.token)).resolves.toBeNull();
      await expect(resolve(fresh.token)).resolves.toBe(playlist.id);
    });

    it('answers 404 to another user, and the link keeps working', async () => {
      const playlist = await createPlaylist(ann);
      const link = await share(playlist.id, ann);

      await call('delete', `/playlists/${playlist.id}/share-link`, bob).expect(
        404,
      );

      await expect(resolve(link.token)).resolves.toBe(playlist.id);
    });

    it('answers 404 for an unknown playlist', async () => {
      await call('delete', `/playlists/${missingId}/share-link`, ann).expect(
        404,
      );
    });

    it('answers 401 to an anonymous caller', async () => {
      const playlist = await createPlaylist(ann);
      const link = await share(playlist.id, ann);

      await call('delete', `/playlists/${playlist.id}/share-link`).expect(401);

      await expect(resolve(link.token)).resolves.toBe(playlist.id);
    });
  });

  describe('a user who may view but not share a playlist', () => {
    // No such user exists yet: invites will add them. Until then, let `view`
    // allow everyone to reach the share check.
    beforeEach(() => {
      vi.spyOn(app.get(PlaylistPolicy), 'view').mockReturnValue(true);
    });

    it('gets 403 on POST and DELETE, and the link keeps working', async () => {
      const playlist = await createPlaylist(ann);
      const link = await share(playlist.id, ann);

      await call('post', `/playlists/${playlist.id}/share-link`, bob)
        .send()
        .expect(403);
      await call('delete', `/playlists/${playlist.id}/share-link`, bob).expect(
        403,
      );

      await expect(resolve(link.token)).resolves.toBe(playlist.id);
    });
  });

  it('removes the link with its playlist', async () => {
    const playlist = await createPlaylist(ann);
    const link = await share(playlist.id, ann);

    await testDb.db.delete(playlists).where(eq(playlists.id, playlist.id));

    await expect(resolve(link.token)).resolves.toBeNull();
    expect(await testDb.db.select().from(shareLinks)).toEqual([]);
  });

  it('stores no link for a playlist deleted since it was loaded', async () => {
    // What ShareLinksService.create() sees when a DELETE wins the race.
    const repository = app.get(ShareLinksRepository);

    await expect(repository.replace(missingId, 'hash')).resolves.toBeNull();
    expect(await testDb.db.select().from(shareLinks)).toEqual([]);
  });

  it.each(['', 'not-a-token', 'a'.repeat(43)])(
    'resolves no playlist for the unknown token %j',
    async (token) => {
      const playlist = await createPlaylist(ann);
      await share(playlist.id, ann);

      await expect(resolve(token)).resolves.toBeNull();
    },
  );
});
