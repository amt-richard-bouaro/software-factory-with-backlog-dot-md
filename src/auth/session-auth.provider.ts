import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from '@nestjs/authentication';
import type { User } from '../users/user.js';
import './authentication-types.js';

/**
 * Signs requests in from the session cookie. The user comes from the same
 * query as the session (`DrizzleSessionStore.getSession()`), so it is current
 * on every request; a deleted user (no row joined) ends the session.
 */
@Injectable()
export class SessionAuth extends SessionCookieProvider<User> {
  constructor(registry: AuthenticationRegistry) {
    super();
    registry.registerProvider(this);
  }

  protected validate(session: SessionRecord): User | null {
    return session.extra?.user ?? null;
  }
}
