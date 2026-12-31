import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { CredentialsService } from './credentials.service.js';
import { DrizzleSessionStore } from './drizzle-session.store.js';
import { SessionAuth } from './session-auth.provider.js';

/**
 * Email and password sign-in with server-side session cookies.
 *
 * `AuthenticationModule` registers a global guard: every route in the app
 * needs a signed-in user unless it is marked `@Public()`. Import this module
 * before `AuthorizationModule`, whose guard runs after it.
 */
@Module({
  imports: [
    AuthenticationModule.forRoot({
      // Defaults: cookie `__Host-sid` (HttpOnly, Secure, SameSite=Lax),
      // 7 days absolute lifetime, 1 day idle timeout.
      session: {},
    }),
    UsersModule,
  ],
  controllers: [AuthController],
  providers: [DrizzleSessionStore, SessionAuth, CredentialsService],
})
export class AuthModule {}
