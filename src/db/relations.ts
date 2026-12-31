import { defineRelations } from 'drizzle-orm';
import * as schema from './schema.js';

/**
 * Relations between the tables in `schema.ts`, for relational queries
 * (`db.query.<table>.findMany({ with: ... })`). Foreign keys themselves come
 * from `references()` in the schema.
 */
export const relations = defineRelations(schema, (r) => ({
  users: {
    sessions: r.many.sessions(),
    emailTokens: r.many.emailTokens(),
    playlists: r.many.playlists(),
  },
  sessions: {
    user: r.one.users({ from: r.sessions.userId, to: r.users.id }),
  },
  emailTokens: {
    user: r.one.users({ from: r.emailTokens.userId, to: r.users.id }),
  },
  playlists: {
    owner: r.one.users({ from: r.playlists.ownerId, to: r.users.id }),
    shareLink: r.one.shareLinks({
      from: r.playlists.id,
      to: r.shareLinks.playlistId,
    }),
    tracks: r.many.tracks(),
  },
  shareLinks: {
    playlist: r.one.playlists({
      from: r.shareLinks.playlistId,
      to: r.playlists.id,
    }),
  },
  tracks: {
    playlist: r.one.playlists({
      from: r.tracks.playlistId,
      to: r.playlists.id,
    }),
  },
}));
