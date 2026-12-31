import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { Env } from '../config/env.schema.js';
import { relations } from './relations.js';

/**
 * Registers the PostgreSQL database for the whole application. Inject it in
 * any provider with `@InjectDrizzle() private readonly db: Database`.
 *
 * The node-postgres pool connects on the first query, not at startup, and is
 * closed on application shutdown. Migrations are not run here: apply them as
 * a release step with `npm run db:migrate`, so several instances starting at
 * once don't race to migrate.
 */
@Module({
  imports: [
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        drizzle,
        connection: config.get('DATABASE_URL', { infer: true }),
        relations,
      }),
    }),
  ],
})
export class DatabaseModule {}
