import { z } from 'zod';

export const TRACK_TEXT_MAX_LENGTH = 200;
export const EXTERNAL_URL_MAX_LENGTH = 2048;
/** 24 hours: also keeps the value inside a PostgreSQL `integer`. */
export const DURATION_MAX_SECONDS = 24 * 60 * 60;

const requiredText = z.string().trim().min(1).max(TRACK_TEXT_MAX_LENGTH);
/** 0-based. Past the end means the end: see `TracksRepository`. */
const position = z.int().min(0);

export const addTrackSchema = z.object({
  title: requiredText,
  artist: requiredText,
  /** `null`, an empty string or leaving it out means no album. */
  album: z
    .string()
    .trim()
    .max(TRACK_TEXT_MAX_LENGTH)
    .nullish()
    .transform((value) => value || null),
  durationSeconds: z.int().min(1).max(DURATION_MAX_SECONDS),
  externalUrl: z
    .url({ protocol: /^https?$/, hostname: z.regexes.domain })
    .max(EXTERNAL_URL_MAX_LENGTH),
  /** Where to insert the track; at the end when left out. */
  position: position.optional(),
});
export type AddTrack = z.infer<typeof addTrackSchema>;

/** Move a track to another position. */
export const moveTrackSchema = z.object({ position });
export type MoveTrack = z.infer<typeof moveTrackSchema>;
