import type { DurableObjectStorage } from '@cloudflare/workers-types/index.ts';
import {
  drizzle,
  type DrizzleSqliteDODatabase,
} from 'drizzle-orm/durable-sqlite';
import fs from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

// test-reads: src/cube-backend/**/migrations/*.sql

/** Takes what drizzle calls of an object's storage for the whole of it. */
const isStorage = (over: object): over is DurableObjectStorage =>
  'sql' in over && 'transactionSync' in over;

/** Rows of an old shape: what `fill` writes ahead of the migration `before`. */
export type Old = { before: string; fill: (database: DatabaseSync) => void };

/** SQLite in memory with every migration in the directory `migrations` made, over `old` rows if any. */
export function migrated(migrations: URL, old?: Old): DatabaseSync {
  const database = new DatabaseSync(':memory:');
  for (const file of fs.readdirSync(migrations).toSorted()) {
    if (file === `${old?.before}.sql`) old?.fill(database);
    if (file.endsWith('.sql'))
      database.exec(fs.readFileSync(new URL(file, migrations), 'utf8'));
  }
  return database;
}

/** An object's database, for tests: `migrated`, behind the storage API drizzle works through. */
export function migratedDb(
  migrations: URL,
  old?: Old,
): DrizzleSqliteDODatabase {
  const database = migrated(migrations, old);
  let depth = 0;
  const storage = {
    sql: {
      exec: (query: string, ...params: SQLInputValue[]) => {
        const rows = database.prepare(query).all(...params);
        return {
          toArray: () => rows,
          next: () => rows.values().next(),
          raw: () => ({ toArray: () => rows.map((row) => Object.values(row)) }),
        };
      },
    },
    transactionSync: <Answer>(work: () => Answer): Answer => {
      depth += 1;
      const point = `t${String(depth)}`;
      database.exec(`SAVEPOINT ${point}`);
      try {
        const answer = work();
        database.exec(`RELEASE ${point}`);
        return answer;
      } catch (error) {
        database.exec(`ROLLBACK TO ${point}; RELEASE ${point}`);
        throw error;
      } finally {
        depth -= 1;
      }
    },
  };
  if (!isStorage(storage)) throw new Error('No storage');
  return drizzle(storage);
}
