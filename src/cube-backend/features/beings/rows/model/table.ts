import { sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type { Life } from '../../course';

/** The mannequins set alight and not yet back in their rooms, a row each. */
export const being = sqliteTable('being', {
  id: text().primaryKey(),
  life: text({ mode: 'json' }).$type<Life>().notNull(),
});
