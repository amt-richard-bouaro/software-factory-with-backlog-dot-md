import type { Track } from './track.js';

/** A playlist as the API returns it. */
export interface Playlist {
  id: string;
  ownerId: string;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** A playlist with its tracks in order: `GET /playlists/:id`. */
export interface PlaylistWithTracks extends Playlist {
  tracks: Track[];
}
