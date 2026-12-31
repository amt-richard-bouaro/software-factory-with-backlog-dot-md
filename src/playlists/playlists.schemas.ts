import { z } from 'zod';

export const NAME_MAX_LENGTH = 100;
export const DESCRIPTION_MAX_LENGTH = 1000;

const name = z.string().trim().min(1).max(NAME_MAX_LENGTH);
/** `null` (or an empty string) means no description. */
const description = z
  .string()
  .trim()
  .max(DESCRIPTION_MAX_LENGTH)
  .nullable()
  .transform((value) => value || null);

export const createPlaylistSchema = z.object({
  name,
  description: description.optional(),
});
export type CreatePlaylist = z.infer<typeof createPlaylistSchema>;

/** Rename, or change the description; at least one of them. */
export const updatePlaylistSchema = z
  .object({ name, description })
  .partial()
  .refine((body) => body.name !== undefined || body.description !== undefined, {
    message: 'Provide name or description',
  });
export type UpdatePlaylist = z.infer<typeof updatePlaylistSchema>;
