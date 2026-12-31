/**
 * A playlist as anyone holding its share link sees it: `GET /shared/:token`.
 * Read-only, and deliberately narrow: no ids, no owner email, no timestamps.
 * Add a field here only if it is fine for anyone with the link to see it.
 */
export interface SharedPlaylist {
  name: string;
  description: string | null;
  owner: {
    /** `null` when the owner hasn't set one. Never falls back to the email. */
    displayName: string | null;
  };
  /** In order. */
  tracks: SharedTrack[];
}

export interface SharedTrack {
  /** 0-based; the tracks are at 0..n-1. */
  position: number;
  title: string;
  artist: string;
  album: string | null;
  durationSeconds: number;
  externalUrl: string;
}
