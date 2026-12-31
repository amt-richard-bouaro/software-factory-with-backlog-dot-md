import { Policy } from '@nestjs/authorization';
import type { User } from '../users/user.js';

/** What the policy reads from a playlist: who owns it. */
export interface OwnedPlaylist {
  ownerId: string;
}

/**
 * Who may do what to a playlist. Playlists are private to their owner: only
 * the owner may see, change, delete or share one.
 *
 * These are record abilities: `PlaylistsService` calls them with the loaded
 * playlist. A playlist the caller may not `view` answers 404, as if it didn't
 * exist; one they may view but not change answers 403.
 */
@Policy()
export class PlaylistPolicy {
  view(user: User, playlist: OwnedPlaylist): boolean {
    return isOwner(user, playlist);
  }

  update(user: User, playlist: OwnedPlaylist): boolean {
    return isOwner(user, playlist);
  }

  delete(user: User, playlist: OwnedPlaylist): boolean {
    return isOwner(user, playlist);
  }

  /** Create, replace or revoke the playlist's share link. */
  share(user: User, playlist: OwnedPlaylist): boolean {
    return isOwner(user, playlist);
  }
}

function isOwner(user: User, playlist: OwnedPlaylist): boolean {
  return playlist.ownerId === user.id;
}
