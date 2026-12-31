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

// Strength rules apply where a password is chosen (sign-up, reset), not at
// sign-in, so passwords set under older rules still sign in. 128 is far
// below PasswordHasher's 4 KiB limit.
const newPassword = z.string().min(8).max(128);

export const signUpSchema = z.object({
  email,
  password: newPassword,
  displayName,
});
export type SignUp = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().min(1).max(254),
  password: z.string().min(1).max(1024),
});
export type SignIn = z.infer<typeof signInSchema>;

/** Any well-formed address: whether it has an account is never told. */
export const requestPasswordResetSchema = z.object({ email });
export type RequestPasswordReset = z.infer<typeof requestPasswordResetSchema>;

export const resetPasswordSchema = z.object({
  /** The `token` query parameter of the emailed link. */
  token: z.string().min(1).max(256),
  password: newPassword,
});
export type ResetPassword = z.infer<typeof resetPasswordSchema>;
