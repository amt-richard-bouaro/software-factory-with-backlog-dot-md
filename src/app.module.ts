import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { AuthorizationModule } from '@nestjs/authorization';
import { ConfigModule } from '@nestjs/config';
import { APP_PIPE } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { envSchema } from './config/env.schema.js';
import { DatabaseModule } from './db/database.module.js';
import { PlaylistsModule } from './playlists/playlists.module.js';
import { RateLimitModule } from './rate-limit/rate-limit.module.js';
import { ShareLinksModule } from './share-links/share-links.module.js';

@Module({
  imports: [
    // Global: inject `ConfigService<Env, true>` anywhere. Validates the
    // environment at startup and refuses to boot on a missing or bad value.
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validationSchema: envSchema,
    }),
    DatabaseModule,
    // Registers the global rate-limit guard. Before AuthModule, so requests
    // are counted even when authentication then refuses them.
    RateLimitModule,
    // Registers the global authentication guard: every route needs a
    // signed-in user unless it is marked @Public().
    AuthModule,
    // Registers the global authorization guard, after authentication's (the
    // app refuses to start the other way round). It denies every handler
    // that declares no check: give each route @Can(Policy, 'ability'),
    // @Can.Anyone() (any signed-in user; the service authorizes records) or
    // @Public(). Guests get 401 from authentication; signed-in users a
    // policy refuses get 403.
    AuthorizationModule.forRoot(),
    PlaylistsModule,
    ShareLinksModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Validates parameters that declare a schema: @Body({ schema }).
    // Registered here rather than in main.ts so tests get it too.
    { provide: APP_PIPE, useValue: new StandardSchemaValidationPipe() },
  ],
})
export class AppModule {}
