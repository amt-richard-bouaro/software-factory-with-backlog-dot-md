import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_PIPE } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { envSchema } from './config/env.schema.js';
import { DatabaseModule } from './db/database.module.js';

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
    // Registers the global authentication guard: every route needs a
    // signed-in user unless it is marked @Public().
    AuthModule,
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
