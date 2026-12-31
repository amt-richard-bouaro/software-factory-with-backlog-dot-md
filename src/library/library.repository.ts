import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../db/database.js';
import { isForeignKeyViolation } from '../db/errors.js';
import { playlists, savedPlaylists, shareLinks, users } from '../db/schema.js';
import type { LibraryPlaylist } from './library-playlist.js';

/** Ids are UUIDs: anything else can't be a playlist (and PostgreSQL would reject it). */
const isPlaylistId = (id: string) => z.uuid().safeParse(id).success;

/** What a library entry reads: no owner id or email, only the display name. */
const entryColumns = {
  id: playlists.id,
  name: playlists.name,
  description: playlists.description,
  ownerDisplayName: users.displayName,
};

/**
 * Joins a saved playlist to the link it was saved from: a row whose link was
 * revoked or replaced matches nothing, so it grants nothing.
 */
const liveLink = and(
  eq(shareLinks.playlistId, savedPlaylists.playlistId),
  eq(shareLinks.tokenHash, savedPlaylists.tokenHash),
);

@Injectable()
export class LibraryRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** The user's own playlists and the ones they saved, newest first. */
  async findByUser(userId: string): Promise<LibraryPlaylist[]> {
    const [owned, saved] = await Promise.all([
      this.db
        .select({ ...entryColumns, addedAt: playlists.createdAt })
        .from(playlists)
        .innerJoin(users, eq(users.id, playlists.ownerId))
        .where(eq(playlists.ownerId, userId)),
      this.findSaved(eq(savedPlaylists.userId, userId)),
    ]);
    return [
      ...owned.map((row) => toEntry(row, true)),
      ...saved.map((row) => toEntry(row, false)),
    ].sort(
      (a, b) =>
        b.addedAt.getTime() - a.addedAt.getTime() || b.id.localeCompare(a.id),
    );
  }

  /** One playlist the user saved, while its link is live; else `null`. */
  async findSavedEntry(
    userId: string,
    playlistId: string,
  ): Promise<LibraryPlaylist | null> {
    if (!isPlaylistId(playlistId)) return null;
    const [row] = await this.findSaved(
      and(
        eq(savedPlaylists.userId, userId),
        eq(savedPlaylists.playlistId, playlistId),
      ),
    );
    return row ? toEntry(row, false) : null;
  }

  /**
   * The hash of the link the user saved the playlist from, while that link is
   * live; `null` when they never saved it or the link was revoked or replaced.
   */
  async findLiveTokenHash(
    userId: string,
    playlistId: string,
  ): Promise<string | null> {
    if (!isPlaylistId(playlistId)) return null;
    const [row] = await this.db
      .select({ tokenHash: savedPlaylists.tokenHash })
      .from(savedPlaylists)
      .innerJoin(shareLinks, liveLink)
      .where(
        and(
          eq(savedPlaylists.userId, userId),
          eq(savedPlaylists.playlistId, playlistId),
        ),
      );
    return row?.tokenHash ?? null;
  }

  /**
   * Saves the playlist to the user's library, from the link with this token
   * hash. Saving again keeps the original date and follows the newer link.
   * `false` when the playlist (or the user) no longer exists.
   */
  async save(
    userId: string,
    playlistId: string,
    tokenHash: string,
  ): Promise<boolean> {
    try {
      await this.db
        .insert(savedPlaylists)
        .values({ userId, playlistId, tokenHash })
        .onConflictDoUpdate({
          target: [savedPlaylists.userId, savedPlaylists.playlistId],
          set: { tokenHash: sql`excluded.token_hash` },
        });
      return true;
    } catch (error) {
      if (isForeignKeyViolation(error)) return false;
      throw error;
    }
  }

  /** Removes a saved playlist from the user's library, if it is there. */
  async remove(userId: string, playlistId: string): Promise<void> {
    if (!isPlaylistId(playlistId)) return;
    await this.db
      .delete(savedPlaylists)
      .where(
        and(
          eq(savedPlaylists.userId, userId),
          eq(savedPlaylists.playlistId, playlistId),
        ),
      );
  }

  private findSaved(where: SQL | undefined) {
    return this.db
      .select({ ...entryColumns, addedAt: savedPlaylists.createdAt })
      .from(savedPlaylists)
      .innerJoin(shareLinks, liveLink)
      .innerJoin(playlists, eq(playlists.id, savedPlaylists.playlistId))
      .innerJoin(users, eq(users.id, playlists.ownerId))
      .where(where);
  }
}

function toEntry(
  row: {
    id: string;
    name: string;
    description: string | null;
    ownerDisplayName: string | null;
    addedAt: Date;
  },
  owned: boolean,
): LibraryPlaylist {
  const { id, name, description, ownerDisplayName, addedAt } = row;
  return {
    id,
    name,
    description,
    owned,
    owner: { displayName: ownerDisplayName },
    addedAt,
  };
}
