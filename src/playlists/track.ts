/** A track in a playlist, as the API returns it. */
export interface Track {
  id: string;
  playlistId: string;
  /** 0-based; a playlist's tracks are always at 0..n-1. */
  position: number;
  title: string;
  artist: string;
  album: string | null;
  durationSeconds: number;
  externalUrl: string;
  createdAt: Date;
}
