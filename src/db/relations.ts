import { defineRelations } from 'drizzle-orm';
import * as schema from './schema.js';

/**
 * Relations between the tables in `schema.ts`, for relational queries
 * (`db.query.<table>.findMany({ with: ... })`). Foreign keys themselves come
 * from `references()` in the schema.
 */
export const relations = defineRelations(schema, (r) => ({
  users: { sessions: r.many.sessions() },
  sessions: {
    user: r.one.users({ from: r.sessions.userId, to: r.users.id }),
  },
}));
