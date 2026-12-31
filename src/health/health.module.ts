import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';
import { DatabaseHealthIndicator } from './database.health.js';
import { HealthController } from './health.controller.js';

/**
 * `GET /health/live` (liveness) and `GET /health/ready` (readiness, checks
 * the database).
 */
@Module({
  imports: [
    // On SIGTERM, readiness answers 503 for this long before Nest closes, so
    // the load balancer stops sending traffic first. Needs
    // app.enableShutdownHooks() (main.ts).
    TerminusModule.forRoot({ gracefulShutdownTimeoutMs: 2000 }),
  ],
  controllers: [HealthController],
  providers: [DatabaseHealthIndicator],
})
export class HealthModule {}
