import type { User } from '../users/user.js';

// Tells @nestjs/authentication the app's user type once: @CurrentUser(),
// AuthenticationContext and the providers follow it.
declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: User;
    /** What `DrizzleSessionStore.getSession()` joins in, for `SessionAuth`. */
    sessionExtra: { user: User };
  }
}
