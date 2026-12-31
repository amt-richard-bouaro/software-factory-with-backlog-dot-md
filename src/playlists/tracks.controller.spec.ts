import type { INestApplication } from '@nestjs/common';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import { Test } from '@nestjs/testing';
import { asc, eq, sql } from 'drizzle-orm';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  createTestDatabase,
  type TestDatabase,
} from '../../test/utils/test-database.js';
import { AppModule } from '../app.module.js';
import { isUniqueViolation } from '../db/errors.js';
import { tracks } from '../db/schema.js';
import { PlaylistPolicy } from './playlist.policy.js';

interface TrackBody {
  id: string;
  playlistId: string;
  position: number;
  title: string;
  artist: string;
  album: string | null;
  durationSeconds: number;
  externalUrl: string;
  createdAt: string;
}

describe('Playlist tracks (HTTP)', () => {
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

  async function createPlaylist(as: { cookie: string } = ann) {
    const res = await call('post', '/playlists', as)
      .send({ name: 'Road trip' })
      .expect(201);
    return res.body as { id: string; updatedAt: string };
  }

  const trackInput = (title: string) => ({
    title,
    artist: 'The Artist',
    durationSeconds: 200,
    externalUrl: `https://open.spotify.com/track/${title}`,
  });

  async function addTrack(
    playlistId: string,
    body: object,
    as: { cookie: string } = ann,
  ): Promise<TrackBody> {
    const res = await call('post', `/playlists/${playlistId}/tracks`, as)
      .send(body)
      .expect(201);
    return res.body as TrackBody;
  }

  /** Adds tracks with these titles, in order. */
  async function addTracks(playlistId: string, titles: string[]) {
    const added: TrackBody[] = [];
    for (const title of titles) {
      added.push(await addTrack(playlistId, trackInput(title)));
    }
    return added;
  }

  /** The titles of the playlist's tracks in order, as GET returns them. */
  async function titles(playlistId: string, as = ann) {
    const res = await call('get', `/playlists/${playlistId}`, as).expect(200);
    const list = res.body.tracks as TrackBody[];
    expect(list.map((t) => t.position)).toEqual(list.map((_, i) => i));
    return list.map((t) => t.title);
  }

  /** The positions stored for the playlist, straight from the database. */
  async function storedPositions(playlistId: string) {
    const rows = await testDb.db
      .select({ position: tracks.position })
      .from(tracks)
      .where(eq(tracks.playlistId, playlistId))
      .orderBy(asc(tracks.position));
    return rows.map((r) => r.position);
  }

  const missingId = '00000000-0000-4000-8000-000000000000';

  describe('POST /playlists/:id/tracks', () => {
    it('adds a track at the end', async () => {
      const playlist = await createPlaylist();
      await addTracks(playlist.id, ['A', 'B']);

      const res = await call('post', `/playlists/${playlist.id}/tracks`, ann)
        .send({
          title: '  Song ',
          artist: ' Singer ',
          album: ' Album ',
          durationSeconds: 245,
          externalUrl: 'https://www.youtube.com/watch?v=abc123',
        })
        .expect(201);

      expect(res.body).toEqual({
        id: expect.any(String),
        playlistId: playlist.id,
        position: 2,
        title: 'Song',
        artist: 'Singer',
        album: 'Album',
        durationSeconds: 245,
        externalUrl: 'https://www.youtube.com/watch?v=abc123',
        createdAt: expect.any(String),
      });
      expect(await titles(playlist.id)).toEqual(['A', 'B', 'Song']);
    });

    it('inserts a track at a given position and moves the rest down', async () => {
      const playlist = await createPlaylist();
      await addTracks(playlist.id, ['A', 'B', 'C']);

      const track = await addTrack(playlist.id, {
        ...trackInput('X'),
        position: 1,
      });

      expect(track.position).toBe(1);
      expect(await titles(playlist.id)).toEqual(['A', 'X', 'B', 'C']);
    });

    it('inserts at the start', async () => {
      const playlist = await createPlaylist();
      await addTracks(playlist.id, ['A', 'B']);

      await addTrack(playlist.id, { ...trackInput('X'), position: 0 });

      expect(await titles(playlist.id)).toEqual(['X', 'A', 'B']);
    });

    it('adds at the end when the position is past the end', async () => {
      const playlist = await createPlaylist();
      await addTracks(playlist.id, ['A', 'B']);

      const track = await addTrack(playlist.id, {
        ...trackInput('X'),
        position: 99,
      });

      expect(track.position).toBe(2);
      expect(await titles(playlist.id)).toEqual(['A', 'B', 'X']);
    });

    it.each([
      ['left out', {}],
      ['null', { album: null }],
      ['empty', { album: '  ' }],
    ])('stores no album when it is %s', async (_, album) => {
      const playlist = await createPlaylist();

      const track = await addTrack(playlist.id, {
        ...trackInput('A'),
        ...album,
      });

      expect(track.album).toBeNull();
    });

    it("moves the playlist's updatedAt forward", async () => {
      const playlist = await createPlaylist();

      await addTrack(playlist.id, trackInput('A'));

      const res = await call('get', `/playlists/${playlist.id}`, ann);
      expect(new Date(res.body.updatedAt).getTime()).toBeGreaterThanOrEqual(
        new Date(playlist.updatedAt).getTime(),
      );
    });

    it.each([
      ['no title', { title: undefined }],
      ['a blank title', { title: '   ' }],
      ['a title over 200 characters', { title: 'a'.repeat(201) }],
      ['no artist', { artist: undefined }],
      ['an album over 200 characters', { album: 'a'.repeat(201) }],
      ['no duration', { durationSeconds: undefined }],
      ['a zero duration', { durationSeconds: 0 }],
      ['a fractional duration', { durationSeconds: 3.5 }],
      ['a duration over 24 hours', { durationSeconds: 86_401 }],
      ['a duration that is a string', { durationSeconds: '200' }],
      ['no link', { externalUrl: undefined }],
      ['a link that is not a URL', { externalUrl: 'not a url' }],
      ['an ftp link', { externalUrl: 'ftp://example.com/song.mp3' }],
      ['a javascript link', { externalUrl: 'javascript:alert(1)' }],
      [
        'a link over 2048 characters',
        { externalUrl: `https://example.com/${'a'.repeat(2048)}` },
      ],
      ['a negative position', { position: -1 }],
      ['a fractional position', { position: 1.5 }],
    ])('answers 400 to %s', async (_, override) => {
      const playlist = await createPlaylist();

      const res = await call('post', `/playlists/${playlist.id}/tracks`, ann)
        .send({ ...trackInput('A'), ...override })
        .expect(400);

      expect(res.body).toMatchObject({ statusCode: 400 });
      expect(await storedPositions(playlist.id)).toEqual([]);
    });

    it.each([
      ["another user's playlist", (annsId: string) => annsId],
      ['an unknown playlist', () => missingId],
      ['a playlist id that is not a UUID', () => 'not-a-uuid'],
    ])('answers 404 for %s', async (_, idFor) => {
      const playlist = await createPlaylist(ann);

      await call('post', `/playlists/${idFor(playlist.id)}/tracks`, bob)
        .send(trackInput('A'))
        .expect(404);

      expect(await storedPositions(playlist.id)).toEqual([]);
    });

    it('answers 401 to an anonymous caller', async () => {
      const playlist = await createPlaylist();

      await call('post', `/playlists/${playlist.id}/tracks`)
        .send(trackInput('A'))
        .expect(401);
    });
  });

  describe('DELETE /playlists/:id/tracks/:trackId', () => {
    it('removes the track and closes the gap', async () => {
      const playlist = await createPlaylist();
      const [, b] = await addTracks(playlist.id, ['A', 'B', 'C', 'D']);

      await call(
        'delete',
        `/playlists/${playlist.id}/tracks/${b.id}`,
        ann,
      ).expect(204);

      expect(await titles(playlist.id)).toEqual(['A', 'C', 'D']);
    });

    it('removes the first and the last track', async () => {
      const playlist = await createPlaylist();
      const [a, , c] = await addTracks(playlist.id, ['A', 'B', 'C']);

      await call('delete', `/playlists/${playlist.id}/tracks/${a.id}`, ann);
      await call('delete', `/playlists/${playlist.id}/tracks/${c.id}`, ann);

      expect(await titles(playlist.id)).toEqual(['B']);
    });

    it('answers 404 for an unknown or already removed track', async () => {
      const playlist = await createPlaylist();
      const [a] = await addTracks(playlist.id, ['A', 'B']);
      const path = `/playlists/${playlist.id}/tracks`;
      await call('delete', `${path}/${a.id}`, ann).expect(204);

      await call('delete', `${path}/${a.id}`, ann).expect(404);
      await call('delete', `${path}/${missingId}`, ann).expect(404);
      await call('delete', `${path}/not-a-uuid`, ann).expect(404);
      expect(await titles(playlist.id)).toEqual(['B']);
    });

    it("answers 404 for a track of another of the caller's playlists", async () => {
      const first = await createPlaylist();
      const second = await createPlaylist();
      const [a] = await addTracks(first.id, ['A']);

      await call(
        'delete',
        `/playlists/${second.id}/tracks/${a.id}`,
        ann,
      ).expect(404);

      expect(await titles(first.id)).toEqual(['A']);
    });

    it('answers 404 to another user, and keeps the track', async () => {
      const playlist = await createPlaylist();
      const [a] = await addTracks(playlist.id, ['A']);

      await call(
        'delete',
        `/playlists/${playlist.id}/tracks/${a.id}`,
        bob,
      ).expect(404);

      expect(await titles(playlist.id)).toEqual(['A']);
    });

    it('answers 401 to an anonymous caller', async () => {
      const playlist = await createPlaylist();
      const [a] = await addTracks(playlist.id, ['A']);

      await call('delete', `/playlists/${playlist.id}/tracks/${a.id}`).expect(
        401,
      );
    });
  });

  describe('PATCH /playlists/:id/tracks/:trackId', () => {
    let playlistId: string;
    let byTitle: Record<string, TrackBody>;

    beforeEach(async () => {
      playlistId = (await createPlaylist()).id;
      const added = await addTracks(playlistId, ['A', 'B', 'C', 'D', 'E']);
      byTitle = Object.fromEntries(added.map((t) => [t.title, t]));
    });

    const move = (title: string, position: unknown, as = ann) =>
      call(
        'patch',
        `/playlists/${playlistId}/tracks/${byTitle[title].id}`,
        as,
      ).send({ position });

    it('moves a track down, and returns it at its new position', async () => {
      const res = await move('B', 3).expect(200);

      expect(res.body).toEqual({ ...byTitle.B, position: 3 });
      expect(await titles(playlistId)).toEqual(['A', 'C', 'D', 'B', 'E']);
    });

    it('moves a track up', async () => {
      await move('D', 1).expect(200);

      expect(await titles(playlistId)).toEqual(['A', 'D', 'B', 'C', 'E']);
    });

    it('moves the first track to the end and back', async () => {
      await move('A', 4).expect(200);
      expect(await titles(playlistId)).toEqual(['B', 'C', 'D', 'E', 'A']);

      await move('A', 0).expect(200);
      expect(await titles(playlistId)).toEqual(['A', 'B', 'C', 'D', 'E']);
    });

    it('leaves the order alone when the position is unchanged', async () => {
      const res = await move('C', 2).expect(200);

      expect(res.body.position).toBe(2);
      expect(await titles(playlistId)).toEqual(['A', 'B', 'C', 'D', 'E']);
    });

    it('moves to the end when the position is past the end', async () => {
      const res = await move('B', 50).expect(200);

      expect(res.body.position).toBe(4);
      expect(await titles(playlistId)).toEqual(['A', 'C', 'D', 'E', 'B']);
    });

    it.each([
      ['no position', undefined],
      ['a negative position', -1],
      ['a fractional position', 1.5],
      ['a position that is a string', '2'],
      ['a null position', null],
    ])('answers 400 to %s', async (_, position) => {
      await move('B', position).expect(400);

      expect(await titles(playlistId)).toEqual(['A', 'B', 'C', 'D', 'E']);
    });

    it('answers 404 for an unknown track', async () => {
      const path = `/playlists/${playlistId}/tracks`;

      await call('patch', `${path}/${missingId}`, ann)
        .send({ position: 0 })
        .expect(404);
      await call('patch', `${path}/not-a-uuid`, ann)
        .send({ position: 0 })
        .expect(404);
    });

    it("answers 404 for a track of another of the caller's playlists", async () => {
      const other = await createPlaylist();

      await call('patch', `/playlists/${other.id}/tracks/${byTitle.B.id}`, ann)
        .send({ position: 0 })
        .expect(404);

      expect(await titles(playlistId)).toEqual(['A', 'B', 'C', 'D', 'E']);
    });

    it('answers 404 to another user, and keeps the order', async () => {
      await move('B', 0, bob).expect(404);

      expect(await titles(playlistId)).toEqual(['A', 'B', 'C', 'D', 'E']);
    });

    it('answers 401 to an anonymous caller', async () => {
      await call('patch', `/playlists/${playlistId}/tracks/${byTitle.B.id}`)
        .send({ position: 0 })
        .expect(401);
    });
  });

  describe('GET /playlists/:id', () => {
    it('includes the tracks in order', async () => {
      const playlist = await createPlaylist();
      const [a, b] = await addTracks(playlist.id, ['A', 'B']);
      const c = await addTrack(playlist.id, {
        ...trackInput('C'),
        position: 0,
      });

      const res = await call('get', `/playlists/${playlist.id}`, ann).expect(
        200,
      );

      expect(res.body.tracks).toEqual([
        { ...c, position: 0 },
        { ...a, position: 1 },
        { ...b, position: 2 },
      ]);
    });

    it('has no tracks for a new playlist, and the list has none at all', async () => {
      const playlist = await createPlaylist();
      await addTracks(playlist.id, ['A']);
      const empty = await createPlaylist();

      await call('get', `/playlists/${empty.id}`, ann)
        .expect(200)
        .expect((res) => expect(res.body.tracks).toEqual([]));
      const list = await call('get', '/playlists', ann).expect(200);
      for (const item of list.body) expect(item).not.toHaveProperty('tracks');
    });
  });

  describe('a user who may view but not change a playlist', () => {
    // No such user exists yet: share links and invites will add them. Until
    // then, let `view` allow everyone to reach the update check.
    beforeEach(() => {
      vi.spyOn(app.get(PlaylistPolicy), 'view').mockReturnValue(true);
    });

    it('sees the tracks but gets 403 on adding, moving and removing', async () => {
      const playlist = await createPlaylist();
      const [a] = await addTracks(playlist.id, ['A', 'B']);
      const path = `/playlists/${playlist.id}/tracks`;

      expect(await titles(playlist.id, bob)).toEqual(['A', 'B']);
      await call('post', path, bob).send(trackInput('X')).expect(403);
      await call('patch', `${path}/${a.id}`, bob)
        .send({ position: 1 })
        .expect(403);
      await call('delete', `${path}/${a.id}`, bob).expect(403);

      expect(await titles(playlist.id)).toEqual(['A', 'B']);
    });
  });

  it('deletes the tracks with their playlist', async () => {
    const playlist = await createPlaylist();
    await addTracks(playlist.id, ['A', 'B']);

    await call('delete', `/playlists/${playlist.id}`, ann).expect(204);

    expect(await testDb.db.select().from(tracks)).toEqual([]);
  });

  describe('concurrent changes', () => {
    it('keep positions unique and contiguous under concurrent reorders', async () => {
      const playlist = await createPlaylist();
      const names = Array.from({ length: 8 }, (_, i) => `T${i}`);
      const added = await addTracks(playlist.id, names);

      // Every track moves several times at once, to positions that overlap.
      const moves = added.flatMap((track, i) =>
        [0, 3, 7].map((offset) =>
          call('patch', `/playlists/${playlist.id}/tracks/${track.id}`, ann)
            .send({ position: (i + offset) % names.length })
            .expect(200),
        ),
      );
      await Promise.all(moves);

      expect(await storedPositions(playlist.id)).toEqual([
        0, 1, 2, 3, 4, 5, 6, 7,
      ]);
      expect((await titles(playlist.id)).sort()).toEqual(names);
    });

    it('keep positions contiguous under concurrent adds, moves and removes', async () => {
      const playlist = await createPlaylist();
      const added = await addTracks(playlist.id, [
        'A',
        'B',
        'C',
        'D',
        'E',
        'F',
      ]);
      const path = `/playlists/${playlist.id}/tracks`;

      await Promise.all([
        call('post', path, ann)
          .send({ ...trackInput('X'), position: 0 })
          .expect(201),
        call('post', path, ann).send(trackInput('Y')).expect(201),
        call('post', path, ann)
          .send({ ...trackInput('Z'), position: 3 })
          .expect(201),
        call('delete', `${path}/${added[1].id}`, ann).expect(204),
        call('delete', `${path}/${added[4].id}`, ann).expect(204),
        call('patch', `${path}/${added[5].id}`, ann)
          .send({ position: 0 })
          .expect(200),
        call('patch', `${path}/${added[0].id}`, ann)
          .send({ position: 99 })
          .expect(200),
      ]);

      expect(await storedPositions(playlist.id)).toEqual([0, 1, 2, 3, 4, 5, 6]);
      expect((await titles(playlist.id)).sort()).toEqual(
        ['A', 'C', 'D', 'F', 'X', 'Y', 'Z'].sort(),
      );
    });
  });

  describe('the database', () => {
    it('rejects two tracks at the same position in a playlist', async () => {
      const playlist = await createPlaylist();
      const [a] = await addTracks(playlist.id, ['A', 'B']);

      const error = await testDb.db
        .update(tracks)
        .set({ position: 1 })
        .where(eq(tracks.id, a.id))
        .catch((e: unknown) => e);

      expect(isUniqueViolation(error)).toBe(true);
      expect(await titles(playlist.id)).toEqual(['A', 'B']);
    });

    it('checks positions when the transaction commits, not row by row', async () => {
      const playlist = await createPlaylist();
      await addTracks(playlist.id, ['A', 'B', 'C']);

      // Shifting every position up passes through duplicates mid-statement.
      await testDb.db
        .update(tracks)
        .set({ position: sql`${tracks.position} + 1` })
        .where(eq(tracks.playlistId, playlist.id));

      expect(await storedPositions(playlist.id)).toEqual([1, 2, 3]);
    });

    it('rejects a negative position', async () => {
      const playlist = await createPlaylist();
      const [a] = await addTracks(playlist.id, ['A']);

      await expect(
        testDb.db
          .update(tracks)
          .set({ position: -1 })
          .where(eq(tracks.id, a.id)),
      ).rejects.toThrow();
    });
  });
});
