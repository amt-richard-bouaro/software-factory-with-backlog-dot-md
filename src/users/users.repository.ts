import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { isUniqueViolation } from '../db/errors.js';
import { users } from '../db/schema.js';
import type { User } from './user.js';

/** The columns every caller gets: everything but the password hash. */
export const userColumns = {
  id: users.id,
  email: users.email,
  displayName: users.displayName,
  createdAt: users.createdAt,
};

@Injectable()
export class UsersRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** Creates a user; 409 when the email is taken. `email` must be normalized. */
  async create(
    email: string,
    passwordHash: string,
    displayName: string | null = null,
  ): Promise<User> {
    try {
      const [user] = await this.db
        .insert(users)
        .values({ email, passwordHash, displayName })
        .returning(userColumns);
      return user;
    } catch (error) {
      // Insert and catch, rather than look up first: two concurrent sign-ups
      // with the same email would both pass a lookup.
      if (isUniqueViolation(error)) {
        throw new ConflictException('Email already registered');
      }
      throw error;
    }
  }

  async findById(id: string): Promise<User | null> {
    const [user] = await this.db
      .select(userColumns)
      .from(users)
      .where(eq(users.id, id));
    return user ?? null;
  }

  /** The user and their password hash, for checking a password only. */
  async findCredentials(
    email: string,
  ): Promise<{ user: User; passwordHash: string } | null> {
    const [row] = await this.db
      .select({ ...userColumns, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.email, email));
    if (!row) return null;
    const { passwordHash, ...user } = row;
    return { user, passwordHash };
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.db.update(users).set({ passwordHash }).where(eq(users.id, id));
  }
}
