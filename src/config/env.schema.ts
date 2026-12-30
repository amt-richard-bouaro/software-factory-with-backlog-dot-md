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
export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  /** PostgreSQL connection string. */
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: requiredOr('must be a postgres:// or postgresql:// URL'),
  }),
  /** Secret used to sign session cookies. */
  SESSION_SECRET: z
    .string({ error: requiredOr('must be a string') })
    .min(32, { error: 'must be at least 32 characters long' }),
});

/** The validated, typed configuration served by `ConfigService`. */
export type Env = z.infer<typeof envSchema>;
