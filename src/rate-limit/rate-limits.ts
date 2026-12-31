import { type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { ThrottlerOptions } from '@nestjs/throttler';

const MINUTE = 60_000;

/** Which tighter limits a route opts into, on top of the global one. */
type RateLimitGroup = 'auth' | 'share';
const RATE_LIMIT_GROUP = 'rate-limit:group';

/**
 * Sign-in and sign-up: limited per client IP and per email address, so
 * neither one machine nor a botnet aimed at one account can guess passwords
 * quickly. The route's body must carry an `email`.
 */
export const AuthRateLimit = () =>
  SetMetadata(RATE_LIMIT_GROUP, 'auth' satisfies RateLimitGroup);

/** Public share links: limited per client IP, against token guessing. */
export const ShareRateLimit = () =>
  SetMetadata(RATE_LIMIT_GROUP, 'share' satisfies RateLimitGroup);

function groupOf(context: ExecutionContext): RateLimitGroup | undefined {
  return (
    Reflect.getMetadata(RATE_LIMIT_GROUP, context.getHandler()) ??
    Reflect.getMetadata(RATE_LIMIT_GROUP, context.getClass())
  );
}

/**
 * The email a request names, normalised the way sign-up and sign-in
 * normalise it, so `Ann@Example.com` and `ann@example.com` share a counter.
 * Guards run before validation, so the body is still untrusted here.
 */
function emailOf(context: ExecutionContext): string | undefined {
  const body: unknown = context.switchToHttp().getRequest().body;
  if (typeof body !== 'object' || body === null || !('email' in body)) {
    return undefined;
  }
  const email = body.email;
  if (typeof email !== 'string') return undefined;
  return email.trim().toLowerCase() || undefined;
}

/**
 * Every limit the app enforces. Counters are per route (the throttler's key
 * includes the controller and handler), so sign-in and sign-up each have
 * their own budget. Counts expire `ttl` ms after each hit.
 *
 * The name `default` is the only one for which the throttler sends a plain
 * `Retry-After`; `RateLimitGuard` adds it for the others.
 */
export const RATE_LIMITS: ThrottlerOptions[] = [
  // Every route, per client IP: a ceiling no real user reaches.
  { name: 'default', ttl: MINUTE, limit: 100 },
  {
    name: 'auth-ip',
    ttl: MINUTE,
    limit: 10,
    skipIf: (context) => groupOf(context) !== 'auth',
  },
  {
    name: 'auth-email',
    ttl: MINUTE,
    limit: 5,
    // No usable email: validation answers 400, nothing to count.
    skipIf: (context) =>
      groupOf(context) !== 'auth' || emailOf(context) === undefined,
    getTracker: (_req, context) => `email:${emailOf(context)}`,
  },
  {
    name: 'share-ip',
    ttl: MINUTE,
    limit: 30,
    skipIf: (context) => groupOf(context) !== 'share',
  },
];
