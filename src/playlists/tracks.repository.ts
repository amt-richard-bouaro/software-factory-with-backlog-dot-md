import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, gt, gte, lt, lte, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../db/database.js';
import { playlists, tracks } from '../db/schema.js';
import type { Track } from './track.js';

/** The columns the API returns, listed so new ones are opt-in. */
const trackColumns = {
  id: tracks.id,
  playlistId: tracks.playlistId,
  position: tracks.position,
  title: tracks.title,
  artist: tracks.artist,
  album: tracks.album,
  durationSeconds: tracks.durationSeconds,
  externalUrl: tracks.externalUrl,
  createdAt: tracks.createdAt,
};

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/** Ids are UUIDs: anything else can't be a track (and PostgreSQL would reject it). */
const isTrackId = (id: string) => z.uuid().safeParse(id).success;

export interface NewTrack {
  title: string;
  artist: string;
  album: string | null;
  durationSeconds: number;
  externalUrl: string;
}

/**
 * A playlist's tracks, kept at positions 0..n-1.
 *
 * Every write runs in one transaction that starts by locking the playlist's
 * row (and moving its `updatedAt`), so writes to the same playlist's tracks
 * run one after another: each one counts and shifts positions with the
 * previous one already committed. The deferred unique constraint on
 * `(playlist_id, position)` is the final check: a transaction that would leave
 * two tracks at the same position fails at commit.
 *
 * Writes answer `null` (or `false`) when the playlist or track no longer
 * exists.
 */
@Injectable()
export class TracksRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** The playlist's tracks, in order. */
  findByPlaylist(playlistId: string): Promise<Track[]> {
    return this.db
      .select(trackColumns)
      .from(tracks)
      .where(eq(tracks.playlistId, playlistId))
      .orderBy(asc(tracks.position));
  }

  /**
   * Inserts a track at `position`, moving the tracks from there on down one;
   * at the end when `position` is left out or past the end.
   */
  add(
    playlistId: string,
    values: NewTrack,
    position?: number,
  ): Promise<Track | null> {
    return this.db.transaction(async (tx) => {
      if (!(await lockPlaylist(tx, playlistId))) return null;
      const count = await countTracks(tx, playlistId);
      const at = Math.min(position ?? count, count);
      if (at < count) {
        await tx
          .update(tracks)
          .set({ position: sql`${tracks.position} + 1` })
          .where(
            and(eq(tracks.playlistId, playlistId), gte(tracks.position, at)),
          );
      }
      const [track] = await tx
        .insert(tracks)
        .values({ playlistId, position: at, ...values })
        .returning(trackColumns);
      return track;
    });
  }

  /**
   * Moves a track to `position` (the last one when past the end), shifting
   * the tracks in between by one to close the gap it leaves.
   */
  move(
    playlistId: string,
    trackId: string,
    position: number,
  ): Promise<Track | null> {
    if (!isTrackId(trackId)) return Promise.resolve(null);
    return this.db.transaction(async (tx) => {
      if (!(await lockPlaylist(tx, playlistId))) return null;
      const [track] = await tx
        .select({ position: tracks.position })
        .from(tracks)
        .where(and(eq(tracks.id, trackId), eq(tracks.playlistId, playlistId)));
      if (!track) return null;
      const from = track.position;
      const to = Math.min(position, (await countTracks(tx, playlistId)) - 1);
      const inPlaylist = eq(tracks.playlistId, playlistId);
      if (to > from) {
        await tx
          .update(tracks)
          .set({ position: sql`${tracks.position} - 1` })
          .where(
            and(
              inPlaylist,
              gt(tracks.position, from),
              lte(tracks.position, to),
            ),
          );
      } else if (to < from) {
        await tx
          .update(tracks)
          .set({ position: sql`${tracks.position} + 1` })
          .where(
            and(
              inPlaylist,
              gte(tracks.position, to),
              lt(tracks.position, from),
            ),
          );
      }
      const [moved] = await tx
        .update(tracks)
        .set({ position: to })
        .where(eq(tracks.id, trackId))
        .returning(trackColumns);
      return moved;
    });
  }

  /** Whether the track was removed; the tracks after it move up one. */
  remove(playlistId: string, trackId: string): Promise<boolean> {
    if (!isTrackId(trackId)) return Promise.resolve(false);
    return this.db.transaction(async (tx) => {
      if (!(await lockPlaylist(tx, playlistId))) return false;
      const [removed] = await tx
        .delete(tracks)
        .where(and(eq(tracks.id, trackId), eq(tracks.playlistId, playlistId)))
        .returning({ position: tracks.position });
      if (!removed) return false;
      await tx
        .update(tracks)
        .set({ position: sql`${tracks.position} - 1` })
        .where(
          and(
            eq(tracks.playlistId, playlistId),
            gt(tracks.position, removed.position),
          ),
        );
      return true;
    });
  }
}

/**
 * Locks the playlist's row until the transaction ends, so that other writes
 * to its tracks wait, and records the change in its `updatedAt`. `false` when
 * the playlist no longer exists.
 */
async function lockPlaylist(
  tx: Transaction,
  playlistId: string,
): Promise<boolean> {
  const locked = await tx
    .update(playlists)
    .set({ updatedAt: new Date() })
    .where(eq(playlists.id, playlistId))
    .returning({ id: playlists.id });
  return locked.length > 0;
}

function countTracks(tx: Transaction, playlistId: string): Promise<number> {
  return tx.$count(tracks, eq(tracks.playlistId, playlistId));
}
