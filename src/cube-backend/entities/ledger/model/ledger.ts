import { and, asc, eq, gt, max, notLike, or } from 'drizzle-orm';
import type { DrizzleSqliteDODatabase } from 'drizzle-orm/durable-sqlite';
import { createSelectSchema } from 'drizzle-zod';
import type { z } from 'zod';

import {
  DEATH,
  type Death,
  ENTRY,
  type Entry,
  LOCATION,
  thingOf,
  type Writing,
} from '@/cube/shared/backend-protocol';

import { entry, gift, place, waiting } from './table';

/** What a day's gift is, and the most a player may have and still be given it. */
const DAILY_GIFT = 100;
const GIFTED_UP_TO = 400;

const DAY_MS = 24 * 60 * 60 * 1000;

/** What a player has to themselves: their cubles, and what they carry. */
export type Pocket = Extract<Writing, { about: 'player' }>;

const emptyPocket = (player: string): Pocket => ({
  about: 'player',
  player,
  balance: 0,
  carries: [],
});

const PLACE = createSelectSchema(place, { pose: LOCATION }).omit({
  account: true,
});

/** Where a player is: their pose, and whether they are out on the island. */
export type Place = z.infer<typeof PLACE>;

/** Whoever may be somewhere: null until they have said where. */
export type WithPlace = { at: Place | null };

/**
 * What the world's object keeps in its SQL: the ledger of all that lasts, and
 * beside it what only the server knows of a player. Each call runs
 * synchronously; a caller that needs several to stand or fall together makes
 * them inside one transaction of `db`.
 */
export function ledgerIn(db: DrizzleSqliteDODatabase) {
  /** Writes how a thing now stands, in place of its earlier entry. */
  const write = (writing: Writing): Entry => {
    const last = db
      .select({ seq: max(entry.seq) })
      .from(entry)
      .get();
    const seq = (last?.seq ?? 0) + 1;
    const written = ENTRY.parse({ ...writing, seq });
    const row = { seq, entry: written };
    db.insert(entry)
      .values({ thing: thingOf(written), ...row })
      .onConflictDoUpdate({ target: entry.thing, set: row })
      .run();
    return written;
  };

  /** What `account` has: nothing, where the ledger never heard of it. */
  const pocketOf = (account: string): Pocket => {
    const empty = emptyPocket(account);
    const row = db
      .select()
      .from(entry)
      .where(eq(entry.thing, thingOf(empty)))
      .get();
    const own = row === undefined ? undefined : ENTRY.parse(row.entry);
    return own?.about === 'player' ? own : empty;
  };

  return {
    write,
    pocketOf,

    /**
     * The entries `account`, null for nobody, is told of having those up to
     * `seq`, oldest first: everyone's written since, and always their own.
     */
    toldTo: (account: string | null, seq: number): Entry[] =>
      db
        .select()
        .from(entry)
        .where(
          or(
            and(gt(entry.seq, seq), notLike(entry.thing, 'player/%')),
            account === null
              ? undefined
              : eq(entry.thing, thingOf(emptyPocket(account))),
          ),
        )
        .orderBy(asc(entry.seq))
        .all()
        .map((row) => ENTRY.parse(row.entry)),

    /** Today's gift for `account`: 0 once it was given, or while they have enough. */
    giftFor: (account: string, now: number): number => {
      const day = Math.floor(now / DAY_MS);
      const given = db.select().from(gift).where(eq(gift.account, account));
      if ((given.get()?.day ?? -1) >= day) return 0;
      if (pocketOf(account).balance > GIFTED_UP_TO) return 0;
      db.insert(gift)
        .values({ account, day })
        .onConflictDoUpdate({ target: gift.account, set: { day } })
        .run();
      return DAILY_GIFT;
    },

    /** Where `account` last was, if it ever was anywhere. */
    placeOf: (account: string): Place | null => {
      const row = db
        .select()
        .from(place)
        .where(eq(place.account, account))
        .get();
      return row === undefined ? null : PLACE.parse(row);
    },

    keepPlace: (account: string, at: Place): void => {
      db.insert(place)
        .values({ account, ...at })
        .onConflictDoUpdate({ target: place.account, set: at })
        .run();
    },

    /** The death `account` has yet to watch through. */
    deathOf: (account: string): Death | null => {
      const row = db
        .select()
        .from(waiting)
        .where(eq(waiting.account, account))
        .get();
      return row === undefined ? null : DEATH.parse(row.death);
    },

    /** Has `death` wait for `account`, unless one waits already. */
    die: (account: string, death: Death): void => {
      db.insert(waiting).values({ account, death }).onConflictDoNothing().run();
    },

    rise: (account: string): void => {
      db.delete(waiting).where(eq(waiting.account, account)).run();
    },
  };
}

export type ServerLedger = ReturnType<typeof ledgerIn>;
