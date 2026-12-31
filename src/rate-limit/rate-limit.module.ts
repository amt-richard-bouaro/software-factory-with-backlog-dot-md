import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { RateLimitGuard } from './rate-limit.guard.js';
import { RATE_LIMITS } from './rate-limits.js';

/**
 * Rate limiting for the whole app (`RATE_LIMITS`). Over a limit, a request
 * gets 429 with `Retry-After` in seconds.
 *
 * Import before `AuthModule`: global guards run in module order, so this one
 * counts requests before authentication refuses them, and anonymous traffic
 * is limited per client IP. Counts live in process memory, per instance.
 */
@Module({
  imports: [ThrottlerModule.forRoot({ throttlers: RATE_LIMITS })],
  providers: [{ provide: APP_GUARD, useClass: RateLimitGuard }],
})
export class RateLimitModule {}
