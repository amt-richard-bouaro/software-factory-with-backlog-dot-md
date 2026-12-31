import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import {
  CurrentUser,
  PasswordResetService,
  Public,
  SignInService,
} from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { User } from '../users/user.js';
import {
  requestPasswordResetSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  type RequestPasswordReset,
  type ResetPassword,
  type SignIn,
  type SignUp,
} from './auth.schemas.js';
import { CredentialsService } from './credentials.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly signInService: SignInService,
    private readonly passwordResets: PasswordResetService,
  ) {}

  /** 201 with the new user; 409 when the email is taken. Doesn't sign in. */
  @Public()
  @Post('sign-up')
  signUp(@Body({ schema: signUpSchema }) body: SignUp): Promise<User> {
    return this.credentials.register(
      body.email,
      body.password,
      body.displayName,
    );
  }

  /** Sets the session cookie. A wrong email and a wrong password get the same 401. */
  @Public()
  @Post('sign-in')
  @HttpCode(200)
  async signIn(@Body({ schema: signInSchema }) body: SignIn): Promise<User> {
    const user = await this.credentials.verify(body.email, body.password);
    if (!user) throw new UnauthorizedException('Invalid email or password');
    await this.signInService.signIn(user.id, { method: 'password' });
    return user;
  }

  /** Deletes the session and clears the cookie. */
  @Can.Anyone()
  @Post('sign-out')
  @HttpCode(204)
  async signOut(): Promise<void> {
    if (!(await this.signInService.signOut())) {
      throw new UnauthorizedException();
    }
  }

  /**
   * "Forgot your password?": emails a reset link if the address has an
   * account. 202 for every well-formed address, before the account is even
   * looked up, so neither the answer nor its timing tells which addresses
   * are registered.
   */
  @Public()
  @Post('password-reset')
  @HttpCode(202)
  requestPasswordReset(
    @Body({ schema: requestPasswordResetSchema }) body: RequestPasswordReset,
  ): void {
    this.passwordResets.request(body.email);
  }

  /**
   * Sets a new password with the token from the emailed link, and ends every
   * session of the user. The link works once, within its lifetime, and only
   * while the account keeps the address and password it was sent for: 400
   * otherwise. Doesn't sign in.
   */
  @Public()
  @Post('password-reset/confirm')
  @HttpCode(204)
  async resetPassword(
    @Body({ schema: resetPasswordSchema }) body: ResetPassword,
  ): Promise<void> {
    const result = await this.passwordResets.reset(body.token, body.password);
    if (!result) {
      throw new BadRequestException(
        'This reset link is invalid or has expired',
      );
    }
  }

  @Can.Anyone()
  @Get('me')
  me(@CurrentUser() user: User): User {
    return user;
  }
}
