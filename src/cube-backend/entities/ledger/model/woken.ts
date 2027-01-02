import { and, asc, desc, eq, gt, isNotNull } from 'drizzle-orm';
import type { DrizzleSqliteDODatabase } from 'drizzle-orm/durable-sqlite';

import { woken } from './table';

/** A creature that came alive out of a player's drawing, and how far they have been told of it. */
export type Woken = typeof woken.$inferSelect;

/** What the world's object keeps of the creatures that came alive out of players' drawings, until each is done with. */
export const wokenIn = (db: DrizzleSqliteDODatabase) => ({
  /** Keeps that `creature` came alive out of a drawing of `account`'s at `aliveAt`. */
  keepWoken: (creature: string, account: string, aliveAt: number): void => {
    db.insert(woken)
      .values({ creature, account, aliveAt, pushedUntil: null, isShown: false })
      .run();
  },

  /** Those of `account`'s, the first to come alive first. */
  wokenOf: (account: string): Woken[] =>
    db
      .select()
      .from(woken)
      .where(eq(woken.account, account))
      .orderBy(asc(woken.aliveAt), asc(woken.creature))
      .all(),

  /** Everybody's that came alive after `since` and that no browser has shown yet, in the same order. */
  unshownSince: (since: number): Woken[] =>
    db
      .select()
      .from(woken)
      .where(and(eq(woken.isShown, false), gt(woken.aliveAt, since)))
      .orderBy(asc(woken.aliveAt), asc(woken.creature))
      .all(),

  /** The one `account` was last sent a push about, null for none. */
  lastPushed: (account: string): Woken | null =>
    db
      .select()
      .from(woken)
      .where(and(eq(woken.account, account), isNotNull(woken.pushedUntil)))
      .orderBy(desc(woken.pushedUntil))
      .get() ?? null,

  /** Keeps that a push about `creature` is sent, which runs out at `pushedUntil`. */
  keepPushed: (creature: string, pushedUntil: number): void => {
    db.update(woken)
      .set({ pushedUntil })
      .where(eq(woken.creature, creature))
      .run();
  },

  /** Keeps that a browser has shown a push about `creature`. */
  keepShown: (creature: string): void => {
    db.update(woken)
      .set({ isShown: true })
      .where(eq(woken.creature, creature))
      .run();
  },

  dropWoken: (creature: string): void => {
    db.delete(woken).where(eq(woken.creature, creature)).run();
  },
});
