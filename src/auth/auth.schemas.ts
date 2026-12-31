import { z } from 'zod';

/** Trimmed and lower-cased, so `Ann@Example.com` and `ann@example.com` are one account. */
const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const DISPLAY_NAME_MAX_LENGTH = 50;

/**
 * The name other people see, e.g. on a shared playlist. Optional: `null`,
 * an empty or blank string, or leaving it out means none.
 */
const displayName = z
  .string()
  .trim()
  .max(DISPLAY_NAME_MAX_LENGTH)
  .nullish()
  .transform((value) => value || null);

export const signUpSchema = z.object({
  email,
  // Strength rules apply at sign-up only, so passwords set under older
  // rules still sign in. 128 is far below PasswordHasher's 4 KiB limit.
  password: z.string().min(8).max(128),
  displayName,
});
export type SignUp = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(254),
  password: z.string().min(1).max(1024),
});
export type SignIn = z.infer<typeof signInSchema>;
