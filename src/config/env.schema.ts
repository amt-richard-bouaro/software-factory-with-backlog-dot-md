import { z } from 'zod';

/** Says "is required" when the variable is unset, `message` otherwise. */
const requiredOr = (message: string) => (issue: { input: unknown }) =>
  issue.input === undefined ? 'is required' : message;

/**
 * Every environment variable the app reads. `ConfigModule` validates
 * `process.env` (and `.env`) against this schema at startup, so the app
 * refuses to boot when a required value is missing or malformed.
 *
 * Keep `.env.example` in step with this schema.
 */
export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'production', 'test'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
    /**
     * Where users reach the app, e.g. `https://playlists.example.com`: share
     * links are built on it. Required in production; elsewhere it defaults
     * to `http://localhost:<PORT>`. A trailing slash is dropped.
     */
    PUBLIC_URL: z
      .url({
        protocol: /^https?$/,
        error: 'must be an http:// or https:// URL',
      })
      .transform((url) => url.replace(/\/+$/, ''))
      .optional(),
    /** PostgreSQL connection string. */
    DATABASE_URL: z.url({
      protocol: /^postgres(ql)?$/,
      error: requiredOr('must be a postgres:// or postgresql:// URL'),
    }),
    /** Secret used to sign session cookies. */
    SESSION_SECRET: z
      .string({ error: requiredOr('must be a string') })
      .min(32, { error: 'must be at least 32 characters long' }),
    /**
     * SMTP server for outgoing mail (password reset links), e.g.
     * `smtps://user:pass@smtp.example.com:465`. Required in production;
     * elsewhere, mail is logged instead of sent when it is unset.
     */
    MAIL_URL: z
      .url({
        protocol: /^smtps?$/,
        error: 'must be an smtp:// or smtps:// URL',
      })
      .optional(),
    /**
     * The sender of outgoing mail: `no-reply@example.com` or
     * `Playlist Share <no-reply@example.com>`. Required in production.
     */
    MAIL_FROM: z.string().trim().min(1).optional(),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return;
    // PUBLIC_URL: a localhost default would hand out links nobody else can
    // open. MAIL_*: users must actually get their reset links.
    for (const key of ['PUBLIC_URL', 'MAIL_URL', 'MAIL_FROM'] as const) {
      if (env[key] === undefined) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: 'is required in production',
        });
      }
    }
  })
  .transform((env) => ({
    ...env,
    PUBLIC_URL: env.PUBLIC_URL ?? `http://localhost:${env.PORT}`,
    MAIL_FROM: env.MAIL_FROM ?? 'Playlist Share <no-reply@localhost>',
  }));

/** The validated, typed configuration served by `ConfigService`. */
export type Env = z.infer<typeof envSchema>;
