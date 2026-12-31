import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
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
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
