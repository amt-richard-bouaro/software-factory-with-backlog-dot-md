import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../db/database.js';
import { playlists } from '../db/schema.js';
import type { Playlist } from './playlist.js';

/** The columns the API returns: all of them, listed so new ones are opt-in. */
const playlistColumns = {
  id: playlists.id,
  ownerId: playlists.ownerId,
  name: playlists.name,
  description: playlists.description,
  createdAt: playlists.createdAt,
  updatedAt: playlists.updatedAt,
};

/** Ids are UUIDs: anything else can't be a playlist (and PostgreSQL would reject it). */
const isPlaylistId = (id: string) => z.uuid().safeParse(id).success;

@Injectable()
export class PlaylistsRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async create(
    ownerId: string,
    values: { name: string; description?: string | null },
  ): Promise<Playlist> {
    const [playlist] = await this.db
      .insert(playlists)
      .values({ ownerId, ...values })
      .returning(playlistColumns);
    return playlist;
  }

  /** The owner's playlists, newest first. */
  findByOwner(ownerId: string): Promise<Playlist[]> {
    return this.db
      .select(playlistColumns)
      .from(playlists)
      .where(eq(playlists.ownerId, ownerId))
      .orderBy(desc(playlists.createdAt), desc(playlists.id));
  }

  async findById(id: string): Promise<Playlist | null> {
    if (!isPlaylistId(id)) return null;
    const [playlist] = await this.db
      .select(playlistColumns)
      .from(playlists)
      .where(eq(playlists.id, id));
    return playlist ?? null;
  }

  /** The updated playlist, or `null` when it no longer exists. */
  async update(
    id: string,
    changes: { name?: string; description?: string | null },
  ): Promise<Playlist | null> {
    const [playlist] = await this.db
      .update(playlists)
      .set(changes)
      .where(eq(playlists.id, id))
      .returning(playlistColumns);
    return playlist ?? null;
  }

  /** Whether a playlist was deleted. */
  async delete(id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(playlists)
      .where(eq(playlists.id, id))
      .returning({ id: playlists.id });
    return deleted.length > 0;
  }
}
