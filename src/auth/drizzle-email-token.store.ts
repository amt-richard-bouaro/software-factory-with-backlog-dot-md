import { Injectable } from '@nestjs/common';
import {
  AuthenticationStorage,
  type EmailTokenPurpose,
  type EmailTokenRecord,
  type EmailTokenStore,
} from '@nestjs/authentication';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, desc, eq, lte, notInArray } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { emailTokens } from '../db/schema.js';

type EmailTokenRow = typeof emailTokens.$inferSelect;

/**
 * Keeps `@nestjs/authentication`'s mailed tokens (password reset links) in
 * PostgreSQL, so a link works on every instance and after a restart.
 * Registers itself as the `emailTokens` store; each method follows the rule
 * documented on `EmailTokenStore`, and `drizzle-email-token.store.spec.ts`
 * runs the package's contract suite against it.
 */
@Injectable()
export class DrizzleEmailTokenStore implements EmailTokenStore {
  /**
   * The most tokens kept: anyone can ask for a reset link, so the table must
   * stay bounded. Past it, those that expire first go.
   */
  maxPending = 10_000;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ emailTokens: this });
  }

  async saveEmailToken(record: EmailTokenRecord): Promise<void> {
    // Expired tokens go first, by the service's clock (the new token's
    // creation time).
    await this.db
      .delete(emailTokens)
      .where(lte(emailTokens.expiresAt, record.createdAt));
    await this.db.insert(emailTokens).values({
      id: record.id,
      purpose: record.purpose,
      userId: record.userId,
      email: record.email,
      fingerprint: record.fingerprint ?? null,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
    });
    // Past the cap, keep the tokens that expire last.
    await this.db
      .delete(emailTokens)
      .where(
        notInArray(
          emailTokens.id,
          this.db
            .select({ id: emailTokens.id })
            .from(emailTokens)
            .orderBy(desc(emailTokens.expiresAt))
            .limit(this.maxPending),
        ),
      );
  }

  async consumeEmailToken(
    id: string,
    purpose: EmailTokenPurpose,
  ): Promise<EmailTokenRecord | undefined> {
    // One statement: of concurrent calls, exactly one gets the row.
    const [row] = await this.db
      .delete(emailTokens)
      .where(and(eq(emailTokens.id, id), eq(emailTokens.purpose, purpose)))
      .returning();
    return row && toRecord(row);
  }

  async deleteUserEmailTokens(
    userId: string,
    purpose: EmailTokenPurpose,
  ): Promise<void> {
    await this.db
      .delete(emailTokens)
      .where(
        and(eq(emailTokens.userId, userId), eq(emailTokens.purpose, purpose)),
      );
  }
}

/** Optional fields come back absent, never `null`. */
function toRecord(row: EmailTokenRow): EmailTokenRecord {
  const record: EmailTokenRecord = {
    id: row.id,
    purpose: row.purpose,
    userId: row.userId,
    email: row.email,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
  };
  if (row.fingerprint) record.fingerprint = row.fingerprint;
  return record;
}
