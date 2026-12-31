import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, ne, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { isForeignKeyViolation } from '../db/errors.js';
import { playlists, savedPlaylists, shareLinks } from '../db/schema.js';
import { hashShareToken } from './share-link-token.js';
import type { SharedPlaylist } from './shared-playlist.js';

/** A share link resolved from its token. */
export interface ResolvedShareLink {
  playlistId: string;
  /** Who owns the shared playlist. */
  ownerId: string;
  tokenHash: string;
}

@Injectable()
export class ShareLinksRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /**
   * Stores the playlist's share link, replacing any it had, in one statement:
   * the old token stops working as the new one starts. `null` when the
   * playlist no longer exists.
   *
   * Saved copies of the playlist followed the old link, so they lose access
   * with it; their rows are deleted in the same transaction.
   */
  async replace(
    playlistId: string,
    tokenHash: string,
  ): Promise<{ createdAt: Date } | null> {
    try {
      return await this.db.transaction(async (tx) => {
        const [link] = await tx
          .insert(shareLinks)
          .values({ playlistId, tokenHash })
          .onConflictDoUpdate({
            target: shareLinks.playlistId,
            set: { tokenHash, createdAt: sql`now()` },
          })
          .returning({ createdAt: shareLinks.createdAt });
        await tx
          .delete(savedPlaylists)
          .where(
            and(
              eq(savedPlaylists.playlistId, playlistId),
              ne(savedPlaylists.tokenHash, tokenHash),
            ),
          );
        return link;
      });
    } catch (error) {
      // Deleted since the caller loaded it.
      if (isForeignKeyViolation(error)) return null;
      throw error;
    }
  }

  /**
   * Revokes the playlist's share link, and with it every saved copy of the
   * playlist; whether it had a link.
   */
  async delete(playlistId: string): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const deleted = await tx
        .delete(shareLinks)
        .where(eq(shareLinks.playlistId, playlistId))
        .returning({ playlistId: shareLinks.playlistId });
      await tx
        .delete(savedPlaylists)
        .where(eq(savedPlaylists.playlistId, playlistId));
      return deleted.length > 0;
    });
  }

  /**
   * What the holder of a token sees of the playlist it shares, or `null` for
   * a revoked or unknown token. One query, so the playlist, its owner and its
   * tracks are read together. Only the columns listed here are read: nothing
   * private (ids, the owner's email) can leak into the response.
   */
  findSharedPlaylist(token: string): Promise<SharedPlaylist | null> {
    return this.findSharedPlaylistByTokenHash(hashShareToken(token));
  }

  /** `findSharedPlaylist()`, for the link whose token has this hash. */
  async findSharedPlaylistByTokenHash(
    tokenHash: string,
  ): Promise<SharedPlaylist | null> {
    const link = await this.db.query.shareLinks.findFirst({
      where: { tokenHash },
      columns: {},
      with: {
        playlist: {
          columns: { name: true, description: true },
          with: {
            owner: { columns: { displayName: true } },
            tracks: {
              columns: {
                position: true,
                title: true,
                artist: true,
                album: true,
                durationSeconds: true,
                externalUrl: true,
              },
              orderBy: { position: 'asc' },
            },
          },
        },
      },
    });
    // The relations are required by foreign keys, so a link always has them.
    if (!link?.playlist?.owner) return null;
    const { name, description, owner, tracks } = link.playlist;
    return { name, description, owner, tracks };
  }

  /**
   * The link a token opens, with its playlist's owner, or `null` for a
   * revoked or unknown token.
   */
  async findLinkByToken(token: string): Promise<ResolvedShareLink | null> {
    const [link] = await this.db
      .select({
        playlistId: shareLinks.playlistId,
        tokenHash: shareLinks.tokenHash,
        ownerId: playlists.ownerId,
      })
      .from(shareLinks)
      .innerJoin(playlists, eq(playlists.id, shareLinks.playlistId))
      .where(eq(shareLinks.tokenHash, hashShareToken(token)));
    return link ?? null;
  }

  /** The playlist a token shares, or `null` for a revoked or unknown token. */
  async findPlaylistIdByToken(token: string): Promise<string | null> {
    const [link] = await this.db
      .select({ playlistId: shareLinks.playlistId })
      .from(shareLinks)
      .where(eq(shareLinks.tokenHash, hashShareToken(token)));
    return link?.playlistId ?? null;
  }
}
