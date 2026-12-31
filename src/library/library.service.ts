import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { ShareLinksService } from '../share-links/share-links.service.js';
import type { SharedPlaylist } from '../share-links/shared-playlist.js';
import type { LibraryPlaylist } from './library-playlist.js';
import { LibraryRepository } from './library.repository.js';

/**
 * The signed-in user's library: their own playlists, and other people's they
 * saved from a share link.
 *
 * A saved playlist follows the original (nothing is copied) and is read-only.
 * Holding the link is what grants access, so a saved playlist lasts only as
 * long as the link it was saved from: once the owner revokes or replaces it,
 * the playlist leaves the library and every read answers 404.
 */
@Injectable()
export class LibraryService {
  constructor(
    private readonly repository: LibraryRepository,
    private readonly shareLinks: ShareLinksService,
    private readonly context: AuthenticationContext,
  ) {}

  /** Owned and saved playlists, newest first. */
  list(): Promise<LibraryPlaylist[]> {
    return this.repository.findByUser(this.context.requireUser().id);
  }

  /**
   * Saves the playlist a share link opens. 404 for an unknown, revoked or
   * replaced token; 409 for the caller's own playlist, which is in their
   * library already. Saving again is fine.
   */
  async save(token: string): Promise<LibraryPlaylist> {
    const user = this.context.requireUser();
    const link = await this.shareLinks.findLinkByToken(token);
    if (!link) throw new NotFoundException();
    if (link.ownerId === user.id) {
      throw new ConflictException('This playlist is yours already');
    }
    if (
      !(await this.repository.save(user.id, link.playlistId, link.tokenHash))
    ) {
      throw new NotFoundException();
    }
    // Read back through the live-link check: a link revoked meanwhile is a 404.
    const entry = await this.repository.findSavedEntry(
      user.id,
      link.playlistId,
    );
    if (!entry) throw new NotFoundException();
    return entry;
  }

  /**
   * A saved playlist as it is now, read-only, as its share link shows it.
   * 404 if the caller didn't save it, or its link was revoked or replaced.
   */
  async findSaved(playlistId: string): Promise<SharedPlaylist> {
    const user = this.context.requireUser();
    const tokenHash = await this.repository.findLiveTokenHash(
      user.id,
      playlistId,
    );
    const playlist =
      tokenHash &&
      (await this.shareLinks.findSharedPlaylistByTokenHash(tokenHash));
    if (!playlist) throw new NotFoundException();
    return playlist;
  }

  /** Removes a saved playlist from the library; fine if it isn't there. */
  remove(playlistId: string): Promise<void> {
    return this.repository.remove(this.context.requireUser().id, playlistId);
  }
}
