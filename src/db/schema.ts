/**
 * Database tables, as Drizzle `pgTable()` definitions. drizzle-kit reads this
 * file to generate migrations (`npm run db:generate`), so every table must be
 * exported from here.
 *
 * Tables arrive with the features that need them.
 */
import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

const timestamptz = (name: string) =>
  timestamp(name, { withTimezone: true, mode: 'date' });

export const users = pgTable('users', {
  id: uuid().primaryKey().defaultRandom(),
  /** Stored trimmed and lower-cased, so the unique constraint ignores case. */
  email: text().notNull().unique(),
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
