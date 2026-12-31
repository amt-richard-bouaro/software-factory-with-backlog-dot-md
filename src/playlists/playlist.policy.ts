import { Policy } from '@nestjs/authorization';
import type { User } from '../users/user.js';

/** What the policy reads from a playlist: who owns it. */
export interface OwnedPlaylist {
  ownerId: string;
}

/**
 * Who may do what to a playlist. Playlists are private to their owner: only
 * the owner may change or delete one.
 *
 * These are record abilities: services call them with the loaded playlist,
 * after answering 404 for one that doesn't exist:
 *
 * ```ts
 * const user = this.context.requireUser();
 * const playlist = await this.repository.findById(id);
 * if (!playlist) throw new NotFoundException();
 * await this.authorization.authorize(PlaylistPolicy, 'update', user, playlist); // 403 otherwise
 * ```
 */
@Policy()
export class PlaylistPolicy {
  update(user: User, playlist: OwnedPlaylist): boolean {
    return isOwner(user, playlist);
  }

  delete(user: User, playlist: OwnedPlaylist): boolean {
    return isOwner(user, playlist);
  }
}

function isOwner(user: User, playlist: OwnedPlaylist): boolean {
  return playlist.ownerId === user.id;
}
