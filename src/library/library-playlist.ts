/**
 * A playlist in the caller's library: `GET /library`. Either one they own, or
 * someone else's they saved from its share link.
 */
export interface LibraryPlaylist {
  id: string;
  name: string;
  description: string | null;
  /**
   * `true` for the caller's own playlists. `false` for saved ones: read-only,
   * opened with `GET /library/saved/:id`, and gone once the owner revokes or
   * replaces the link they were saved from.
   */
  owned: boolean;
  owner: {
    /** `null` when the owner hasn't set one. Never falls back to the email. */
    displayName: string | null;
  };
  /** When the caller created it (owned) or saved it (not owned). */
  addedAt: Date;
}
