/** A user as the rest of the app sees it: never with the password hash. */
export interface User {
  id: string;
  email: string;
  /** Shown to other people instead of the email; `null` if not set. */
  displayName: string | null;
  createdAt: Date;
}
