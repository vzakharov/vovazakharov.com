import { asc, eq } from 'drizzle-orm';
import type { DrizzleSqliteDODatabase } from 'drizzle-orm/durable-sqlite';

import type { PushKey } from '@/cube-backend/shared/web-push';

import { notified, pushKey } from './table';

/** What the world's object keeps of the browsers players are pushed to, and the key it is done by. */
export const notifiedIn = (db: DrizzleSqliteDODatabase) => ({
  /** The addresses of the browsers of `account`'s, the one seen longest ago first. */
  browsersOf: (account: string): string[] =>
    db
      .select()
      .from(notified)
      .where(eq(notified.account, account))
      .orderBy(asc(notified.seenAt))
      .all()
      .map(({ endpoint }) => endpoint),

  /** Whose the browser at `endpoint` is, null for nobody's. */
  ownerOf: (endpoint: string): string | null =>
    db.select().from(notified).where(eq(notified.endpoint, endpoint)).get()
      ?.account ?? null,

  /** Keeps that the browser at `endpoint` is `account`'s as of `seenAt`, and nobody else's. */
  keepBrowser: (endpoint: string, account: string, seenAt: number): void => {
    const row = { account, seenAt };
    db.insert(notified)
      .values({ endpoint, ...row })
      .onConflictDoUpdate({ target: notified.endpoint, set: row })
      .run();
  },

  dropBrowser: (endpoint: string): void => {
    db.delete(notified).where(eq(notified.endpoint, endpoint)).run();
  },

  /** The key pushes are signed by, null until one is made. */
  pushKey: (): PushKey | null => db.select().from(pushKey).get() ?? null,

  keepPushKey: (key: PushKey): void => {
    db.insert(pushKey).values(key).run();
  },
});
