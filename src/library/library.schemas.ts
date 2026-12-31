import { z } from 'zod';

/** Save someone else's playlist: the token from its share link. */
export const savePlaylistSchema = z.object({
  // Share tokens are 43 characters; anything else is simply unknown (404).
  token: z.string().trim().min(1).max(200),
});
export type SavePlaylist = z.infer<typeof savePlaylistSchema>;
