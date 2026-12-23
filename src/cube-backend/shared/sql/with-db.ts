import type { DrizzleSqliteDODatabase } from 'drizzle-orm/durable-sqlite';

/** Whatever reads and writes a Durable Object's SQL. */
export type WithDb = { db: DrizzleSqliteDODatabase };
