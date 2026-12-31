import { randomUUID } from 'node:crypto';
import {
  AuthenticationStorage,
  type EmailTokenRecord,
  type EmailTokenStore,
} from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { eq } from 'drizzle-orm';
import {
  createTestDatabase,
  type TestDatabase,
} from '../../test/utils/test-database.js';
import { emailTokens, users } from '../db/schema.js';
import { DrizzleEmailTokenStore } from './drizzle-email-token.store.js';

/**
 * The contract suite makes up user ids, while `email_tokens` references real
 * users by uuid. This wrapper creates a user for each id the suite uses and
 * translates ids both ways, so the suite runs the real store on the real
 * schema, foreign key included.
 */
function withRealUsers(
  store: EmailTokenStore,
  createUser: () => Promise<string>,
): EmailTokenStore {
  const toReal = new Map<string, Promise<string>>();
  const toFake = new Map<string, string>();
  const real = (fake: string) => {
    let id = toReal.get(fake);
    if (!id) {
      id = createUser().then((created) => {
        toFake.set(created, fake);
        return created;
      });
      toReal.set(fake, id);
    }
    return id;
  };
  const fake = (record: EmailTokenRecord): EmailTokenRecord => ({
    ...record,
    userId: toFake.get(record.userId) ?? record.userId,
  });
  return {
    saveEmailToken: async (record) =>
      store.saveEmailToken({ ...record, userId: await real(record.userId) }),
    consumeEmailToken: async (id, purpose) => {
      const record = await store.consumeEmailToken(id, purpose);
      return record && fake(record);
    },
    deleteUserEmailTokens: async (userId, purpose) =>
      store.deleteUserEmailTokens(await real(userId), purpose),
  };
}

describe('DrizzleEmailTokenStore', () => {
  const MAX_PENDING = 5;
  let testDb: TestDatabase;
  let store: DrizzleEmailTokenStore;

  beforeAll(async () => {
    testDb = await createTestDatabase();
    const storage = new AuthenticationStorage({
      contracts: [],
      allowInMemoryStorage: true,
    });
    store = new DrizzleEmailTokenStore(testDb.db, storage);
    store.maxPending = MAX_PENDING;
  });

  afterAll(async () => {
    await testDb.close();
  });

  async function createUser() {
    const [user] = await testDb.db
      .insert(users)
      .values({ email: `${randomUUID()}@example.com`, passwordHash: 'x' })
      .returning({ id: users.id });
    return user.id;
  }

  describe('meets the EmailTokenStore contract', () => {
    const cases = authenticationStoreContract(
      async () => {
        // The maxPending cases need an empty table.
        await testDb.db.delete(emailTokens);
        return { emailTokens: withRealUsers(store, createUser) };
      },
      { contracts: ['emailTokens'], concurrent: true, maxPending: MAX_PENDING },
    );
    for (const c of cases) it(c.name, () => c.run());
  });

  it("deletes a user's tokens with the user", async () => {
    const userId = await createUser();
    const now = new Date();
    const record: EmailTokenRecord = {
      id: randomUUID(),
      purpose: 'password-reset',
      userId,
      email: 'ann@example.com',
      createdAt: now,
      expiresAt: new Date(now.getTime() + 60_000),
    };
    await store.saveEmailToken(record);

    await testDb.db.delete(users).where(eq(users.id, userId));

    await expect(
      store.consumeEmailToken(record.id, 'password-reset'),
    ).resolves.toBeUndefined();
  });
});
