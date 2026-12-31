import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { CurrentUser, Public, SignInService } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { AuthRateLimit } from '../rate-limit/rate-limits.js';
import type { User } from '../users/user.js';
import {
  signInSchema,
  signUpSchema,
  type SignIn,
  type SignUp,
} from './auth.schemas.js';
import { CredentialsService } from './credentials.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly credentials: CredentialsService,
    private readonly signInService: SignInService,
  ) {}

  /** 201 with the new user; 409 when the email is taken. Doesn't sign in. */
  @Public()
  @AuthRateLimit()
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
  @AuthRateLimit()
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

  @Can.Anyone()
  @Get('me')
  me(@CurrentUser() user: User): User {
    return user;
  }
}
