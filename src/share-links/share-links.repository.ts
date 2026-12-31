import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq, sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { isForeignKeyViolation } from '../db/errors.js';
import { shareLinks } from '../db/schema.js';
import { hashShareToken } from './share-link-token.js';

@Injectable()
export class ShareLinksRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /**
   * Stores the playlist's share link, replacing any it had, in one statement:
   * the old token stops working as the new one starts. `null` when the
   * playlist no longer exists.
   */
  async replace(
    playlistId: string,
    tokenHash: string,
  ): Promise<{ createdAt: Date } | null> {
    try {
      const [link] = await this.db
        .insert(shareLinks)
        .values({ playlistId, tokenHash })
        .onConflictDoUpdate({
          target: shareLinks.playlistId,
          set: { tokenHash, createdAt: sql`now()` },
        })
        .returning({ createdAt: shareLinks.createdAt });
      return link;
    } catch (error) {
      // Deleted since the caller loaded it.
      if (isForeignKeyViolation(error)) return null;
      throw error;
    }
  }

  /** Revokes the playlist's share link; whether it had one. */
  async delete(playlistId: string): Promise<boolean> {
    const deleted = await this.db
      .delete(shareLinks)
      .where(eq(shareLinks.playlistId, playlistId))
      .returning({ playlistId: shareLinks.playlistId });
    return deleted.length > 0;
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
