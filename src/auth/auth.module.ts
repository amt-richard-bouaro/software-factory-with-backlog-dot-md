import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { CredentialsService } from './credentials.service.js';
import { DrizzleEmailTokenStore } from './drizzle-email-token.store.js';
import { DrizzleSessionStore } from './drizzle-session.store.js';
import { PasswordResetMailer } from './password-reset.handler.js';
import { PasswordResetMail } from './password-reset.mail.js';
import { ResetPasswordPageController } from './reset-password-page.controller.js';
import { SessionAuth } from './session-auth.provider.js';

/**
 * Email and password sign-in with server-side session cookies, and password
 * reset by email.
 *
 * `AuthenticationModule` registers a global guard: every route in the app
 * needs a signed-in user unless it is marked `@Public()`. Import this module
 * before `AuthorizationModule`, whose guard runs after it.
 */
@Module({
  imports: [
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        // Defaults: cookie `__Host-sid` (HttpOnly, Secure, SameSite=Lax),
        // 7 days absolute lifetime, 1 day idle timeout.
        session: {},
        // Emailed links open `ResetPasswordPageController`'s page, which
        // POSTs the token and the new password. Each link works once, for
        // one hour.
        passwordReset: {
          url: `${config.get('PUBLIC_URL', { infer: true })}/reset-password`,
          ttl: '1h',
        },
      }),
    }),
    UsersModule,
  ],
  controllers: [AuthController, ResetPasswordPageController],
  providers: [
    DrizzleSessionStore,
    DrizzleEmailTokenStore,
    SessionAuth,
    CredentialsService,
    PasswordResetMailer,
    PasswordResetMail,
  ],
})
export class AuthModule {}
