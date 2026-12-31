import { Injectable, Logger } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { HealthIndicatorService } from '@nestjs/terminus';
import { sql } from 'drizzle-orm';
import type { Database } from '../db/database.js';

/** Checks that the database answers a trivial query. */
@Injectable()
export class DatabaseHealthIndicator {
  private readonly logger = new Logger(DatabaseHealthIndicator.name);

  constructor(
    private readonly indicators: HealthIndicatorService,
    @InjectDrizzle() private readonly db: Database,
  ) {}

  isHealthy(key: string) {
    return (
      this.indicators
        .check(key)
        // Return nothing: what the function returns is copied into the body.
        .attempt(async () => {
          await this.db.execute(sql`select 1`);
        })
        // A database that hangs is as unready as one that refuses.
        .withTimeout('1s')
        // The probe is public and the driver's error can name hosts and
        // users: log it here, answer a generic message.
        .withFailureData((error) => {
          this.logger.error('Database health check failed', describe(error));
          return { message: 'Database unavailable' };
        })
    );
  }
}

/**
 * The error's stack and its causes': drizzle wraps the driver's error (say
 * ECONNREFUSED) in a `DrizzleQueryError` whose own stack doesn't show it.
 */
function describe(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const own = error.stack ?? `${error.name}: ${error.message}`;
  return error.cause === undefined
    ? own
    : `${own}\nCaused by: ${describe(error.cause)}`;
}
