import { eq } from 'drizzle-orm';
import type { DrizzleSqliteDODatabase } from 'drizzle-orm/durable-sqlite';

import { type Life, lifeSchema } from '../../course';
import { being } from './table';

/** Where beings are kept while the object sleeps, a row each. */
export type Rows = {
  all: () => Life[];
  put: (life: Life) => void;
  drop: (id: string) => void;
};

/** The rows kept in an object's SQL, each call inside whatever transaction is open. */
export const rowsIn = (db: DrizzleSqliteDODatabase): Rows => ({
  all: () =>
    db
      .select()
      .from(being)
      .all()
      .map(({ life }) => lifeSchema.parse(life)),
  put: (life) => {
    const { id } = life;
    db.insert(being)
      .values({ id, life })
      .onConflictDoUpdate({ target: being.id, set: { life } })
      .run();
  },
  drop: (id) => {
    db.delete(being).where(eq(being.id, id)).run();
  },
});
