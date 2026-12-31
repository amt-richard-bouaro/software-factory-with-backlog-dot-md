/**
 * Database tables, as Drizzle `pgTable()` definitions. drizzle-kit reads this
 * file to generate migrations (`npm run db:generate`), so every table must be
 * exported from here.
 *
 * Tables arrive with the features that need them.
 */
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

const timestamptz = (name: string) =>
  timestamp(name, { withTimezone: true, mode: 'date' });

export const users = pgTable('users', {
  id: uuid().primaryKey().defaultRandom(),
  /** Stored trimmed and lower-cased, so the unique constraint ignores case. */
  email: text().notNull().unique(),
  /**
   * Shown to others, e.g. on a shared playlist; `null` until the user picks
   * one. Trimmed, 1–50 characters (`auth.schemas.ts`).
   */
  displayName: text('display_name'),
  /** scrypt hash from `PasswordHasher`. Never leaves `UsersRepository`. */
  passwordHash: text('password_hash').notNull(),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

/**
 * Server-side sessions for `@nestjs/authentication` (`DrizzleSessionStore`).
 * Kept in PostgreSQL so they survive restarts and are shared by every
 * instance.
 */
export const sessions = pgTable(
  'sessions',
  {
    /** SHA-256 of the cookie token; the token itself is never stored. */
    id: text().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamptz('created_at').notNull(),
    expiresAt: timestamptz('expires_at').notNull(),
    lastActiveAt: timestamptz('last_active_at').notNull(),
    mfa: text({ enum: ['pending', 'verified'] }),
    metadata: jsonb().$type<Record<string, unknown>>(),
  },
  (t) => [
    index('sessions_user_id_idx').on(t.userId),
    index('sessions_expires_at_idx').on(t.expiresAt),
  ],
);

/**
 * Tokens mailed to prove control of an address, for `@nestjs/authentication`
 * (`DrizzleEmailTokenStore`): password reset links. Each works once (taken
 * with `DELETE … RETURNING`) and until `expires_at`.
 */
export const emailTokens = pgTable(
  'email_tokens',
  {
    /** SHA-256 of the token in the link; the token itself is never stored. */
    id: text().primaryKey(),
    purpose: text({ enum: ['password-reset', 'email-verification'] }).notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** The address the link was sent to, and the only one it works for. */
    email: text().notNull(),
    /** Password resets: SHA-256 of the password hash the link replaces. */
    fingerprint: text(),
    createdAt: timestamptz('created_at').notNull(),
    expiresAt: timestamptz('expires_at').notNull(),
  },
  (t) => [
    index('email_tokens_user_id_idx').on(t.userId),
    index('email_tokens_expires_at_idx').on(t.expiresAt),
  ],
);

/**
 * Playlists. Private to their owner: who else may see or change one is up to
 * `PlaylistPolicy`, not a column here.
 */
export const playlists = pgTable(
  'playlists',
  {
    id: uuid().primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Trimmed, 1–100 characters (`playlists.schemas.ts`). */
    name: text().notNull(),
    description: text(),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
    updatedAt: timestamptz('updated_at')
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index('playlists_owner_id_created_at_idx').on(t.ownerId, t.createdAt),
  ],
);

/**
 * A playlist's share link: at most one per playlist. Creating a new one
 * replaces the row, so the old token stops working; revoking deletes it.
 */
export const shareLinks = pgTable('share_links', {
  playlistId: uuid('playlist_id')
    .primaryKey()
    .references(() => playlists.id, { onDelete: 'cascade' }),
  /** SHA-256 of the token in the link; the token itself is never stored. */
  tokenHash: text('token_hash').notNull().unique(),
  createdAt: timestamptz('created_at').notNull().defaultNow(),
});

/**
 * The tracks of a playlist, in order. `position` is 0-based and contiguous
 * within a playlist (0..n-1); `TracksRepository` keeps it so.
 *
 * The unique `(playlist_id, position)` constraint is DEFERRABLE INITIALLY
 * DEFERRED, added by hand in the migration because Drizzle has no builder for
 * it: shifting positions checks it at commit rather than row by row, and two
 * tracks can still never commit with the same position.
 */
export const tracks = pgTable(
  'tracks',
  {
    id: uuid().primaryKey().defaultRandom(),
    playlistId: uuid('playlist_id')
      .notNull()
      .references(() => playlists.id, { onDelete: 'cascade' }),
    position: integer().notNull(),
    /** Trimmed, 1–200 characters (`tracks.schemas.ts`), like `artist`. */
    title: text().notNull(),
    artist: text().notNull(),
    album: text(),
    durationSeconds: integer('duration_seconds').notNull(),
    /** An http(s) link to the track, e.g. on Spotify or YouTube. */
    externalUrl: text('external_url').notNull(),
    createdAt: timestamptz('created_at').notNull().defaultNow(),
  },
  (t) => [
    unique('tracks_playlist_id_position_key').on(t.playlistId, t.position),
    check('tracks_position_check', sql`${t.position} >= 0`),
    check('tracks_duration_seconds_check', sql`${t.durationSeconds} > 0`),
  ],
);
