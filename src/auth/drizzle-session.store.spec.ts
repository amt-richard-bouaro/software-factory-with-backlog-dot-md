import { randomUUID } from 'node:crypto';
import {
  AuthenticationStorage,
  type SessionRecord,
  type SessionStore,
} from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { eq } from 'drizzle-orm';
import {
  createTestDatabase,
  type TestDatabase,
} from '../../test/utils/test-database.js';
import { users } from '../db/schema.js';
import { DrizzleSessionStore } from './drizzle-session.store.js';

/**
 * The contract suite makes up user ids (`user-<uuid>`), while `sessions`
 * references real users by uuid. This wrapper creates a user for each id
 * the suite uses and translates ids both ways, so the suite runs the real
 * store on the real schema, foreign key included.
 */
function withRealUsers(
  store: SessionStore,
  createUser: () => Promise<string>,
): SessionStore {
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
  // Drops `extra` (the joined user), which the suite doesn't expect.
  const fake = ({
    id,
    createdAt,
    expiresAt,
    lastActiveAt,
    mfa,
    metadata,
    userId,
  }: SessionRecord): SessionRecord => ({
    id,
    userId: toFake.get(userId) ?? userId,
    createdAt,
    expiresAt,
    lastActiveAt,
    ...(mfa && { mfa }),
    ...(metadata && { metadata }),
  });
  return {
    getSession: async (id) => {
      const record = await store.getSession(id);
      return record && fake(record);
    },
    createSession: async (record) =>
      store.createSession({ ...record, userId: await real(record.userId) }),
    touchSession: (id, at) => store.touchSession(id, at),
    deleteSession: (id) => store.deleteSession(id),
    listUserSessions: async (userId) =>
      (await store.listUserSessions(await real(userId))).map(fake),
    deleteUserSessions: async (userId) =>
      store.deleteUserSessions(await real(userId)),
  };
}

describe('DrizzleSessionStore', () => {
  let testDb: TestDatabase;
  let store: DrizzleSessionStore;

  beforeAll(async () => {
    testDb = await createTestDatabase();
    const storage = new AuthenticationStorage({
      contracts: [],
      allowInMemoryStorage: true,
    });
    store = new DrizzleSessionStore(testDb.db, storage);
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

  async function createSession(userId: string) {
    const id = randomUUID();
    const now = new Date();
    await store.createSession({
      id,
      userId,
      createdAt: now,
      lastActiveAt: now,
      expiresAt: new Date(now.getTime() + 60_000),
    });
    return id;
  }

  describe('meets the SessionStore contract', () => {
    const cases = authenticationStoreContract(
      () => ({ sessions: withRealUsers(store, createUser) }),
      { contracts: ['sessions'], concurrent: true },
    );
    for (const c of cases) it(c.name, () => c.run());
  });

  it('returns the session with its user, without the password hash', async () => {
    const userId = await createUser();
    const id = await createSession(userId);

    const found = await store.getSession(id);

    expect(found?.extra).toEqual({
      user: {
        id: userId,
        email: expect.any(String),
        displayName: null,
        createdAt: expect.any(Date),
      },
    });
  });

  it("deletes a user's sessions with the user", async () => {
    const userId = await createUser();
    const id = await createSession(userId);

    await testDb.db.delete(users).where(eq(users.id, userId));

    await expect(store.getSession(id)).resolves.toBeUndefined();
  });
});
