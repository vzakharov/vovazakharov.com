import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** The `id` of the table's one row. */
export const ROW_ID = 1;

/**
 * An account object's one table, holding its record in one row: an ordinary
 * table rather than the key-value API, whose table Cloudflare's Data Studio
 * may not read. `pnpm db:cube:codegen` writes its migrations from here.
 */
export const account = sqliteTable(
  'account',
  {
    id: integer().primaryKey(),
    current: text(),
    retired: text({ mode: 'json' }).$type<string[]>().notNull(),
    banned: integer({ mode: 'boolean' }).notNull(),
  },
  (table) => [check('one_row', sql`${table.id} = ${sql.raw(String(ROW_ID))}`)],
);
