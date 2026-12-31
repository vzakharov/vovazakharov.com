import { and, asc, eq } from 'drizzle-orm';
import type { DrizzleSqliteDODatabase } from 'drizzle-orm/durable-sqlite';

import { pick } from '@/kernel/shared/lib/collections';

import type { Taken } from '@/cube/shared/backend-protocol';

import { taken } from './table';

/** What the world's object keeps of the cubons taken by a link: whom each was taken from, and what they have yet to hear of it. */
export const takenIn = (db: DrizzleSqliteDODatabase) => ({
  /** What `account` has yet to hear of the cubons others have taken from it. */
  takenFrom: (account: string): Taken[] =>
    db
      .select(pick(taken, 'cubon', 'isRedeemed'))
      .from(taken)
      .where(and(eq(taken.account, account), eq(taken.isHeard, false)))
      .orderBy(asc(taken.cubon))
      .all(),

  /** Whom the cubon of ID `cubon` was taken from, and how it stands; null where that is not kept, or no longer. */
  takenOf: (cubon: string): typeof taken.$inferSelect | null =>
    db.select().from(taken).where(eq(taken.cubon, cubon)).get() ?? null,

  /** Keeps that the cubon of ID `cubon` is taken from `account`, in place of whoever it was taken from before. */
  keepTaken: (account: string, cubon: string): void => {
    const row = { account, isRedeemed: false, isHeard: false };
    db.insert(taken)
      .values({ cubon, ...row })
      .onConflictDoUpdate({ target: taken.cubon, set: row })
      .run();
  },

  /** Keeps that whoever took the cubon of ID `cubon` has redeemed it, for the one it was taken from to hear. */
  keepRedeemed: (cubon: string): void => {
    db.update(taken)
      .set({ isRedeemed: true, isHeard: false })
      .where(eq(taken.cubon, cubon))
      .run();
  },

  /** Keeps that a cubon is heard to be taken, or drops one heard to be redeemed, of which there is no more to hear. */
  keepHeard: ({ cubon, isRedeemed }: Taken): void => {
    const own = eq(taken.cubon, cubon);
    if (isRedeemed) db.delete(taken).where(own).run();
    else db.update(taken).set({ isHeard: true }).where(own).run();
  },
});
