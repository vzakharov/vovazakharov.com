import {
  and,
  asc,
  eq,
  gt,
  like,
  lte,
  max,
  notLike,
  or,
  type SQL,
} from 'drizzle-orm';
import type { DrizzleSqliteDODatabase } from 'drizzle-orm/durable-sqlite';
import { createSelectSchema } from 'drizzle-zod';
import { z } from 'zod';

import {
  DAILY_GIFT,
  type Death,
  deathSchema,
  doerOf,
  type Drawing,
  type Entry,
  entrySchema,
  FIRST_GIFT,
  type Gift,
  GIFT_DAYS,
  GIFTED_TO,
  type Hung,
  locationSchema,
  POCKET_PREFIX,
  type Recorded,
  type ScoredAt,
  SCORES_PREFIX,
  scoresAt,
  strokesSchema,
  thingOf,
  type ToldGame,
  type Writing,
} from '@/cube/shared/backend-protocol';

import { SESSION_MS } from '@/cube-backend/shared/session';

import {
  drawn,
  entry,
  gift,
  granted,
  place,
  retired,
  taken,
  taxed,
  waiting,
} from './table';

/** The most gifts a player is given in any `GIFT_DAYS` days. */
const GIFTS = 15;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** What a player has to themselves: their cubles, and all they carry. */
export type Pocket = Extract<Writing, { about: 'player' }>;

/** The best scores of one game at one machine. */
type Table = Extract<Entry, { about: 'scores' }>;

const emptyPocket = (player: string): Pocket => ({
  about: 'player',
  player,
  balance: 0,
  matchboxes: [],
});

const placeSchema = createSelectSchema(place, { pose: locationSchema }).omit({
  account: true,
});

const taxedSchema = createSelectSchema(taxed, { at: z.number().array() });

/** Where a player is: their pose, and whether they are out on the island. */
export type Place = z.infer<typeof placeSchema>;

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
    const written = entrySchema.parse({ ...writing, seq });
    const row = { seq, entry: written };
    db.insert(entry)
      .values({ thing: thingOf(written), ...row })
      .onConflictDoUpdate({ target: entry.thing, set: row })
      .run();
    return written;
  };

  /** How `thing` stands; null for one the ledger never heard of. */
  const standing = (thing: string): Entry | null => {
    const row = db.select().from(entry).where(eq(entry.thing, thing)).get();
    return row === undefined ? null : entrySchema.parse(row.entry);
  };

  /** The entry of the drawing pinned in the restroom of key `room`, null where none is. */
  const pinnedIn = (room: string): Hung | null => {
    const hung = standing(`drawing/${room}`);
    return hung?.about === 'drawing' ? hung : null;
  };

  /** The pocket of `account`, null for one who has never had anything. */
  const pocketHeld = (account: string): Pocket | null => {
    const own = standing(thingOf(emptyPocket(account)));
    return own?.about === 'player' ? own : null;
  };

  /** What `account` has: nothing, where the ledger never heard of it. */
  const pocketOf = (account: string): Pocket =>
    pocketHeld(account) ?? emptyPocket(account);

  /** When `account` paid the climbing tax in the hour before `now`, oldest first. */
  const taxedAt = (account: string, now: number): number[] => {
    const own = eq(taxed.account, account);
    const row = db.select().from(taxed).where(own).get();
    if (row === undefined) return [];
    return taxedSchema.parse(row).at.filter((at) => at > now - HOUR_MS);
  };

  const entries = (which?: SQL): Entry[] =>
    db
      .select()
      .from(entry)
      .where(which)
      .orderBy(asc(entry.seq))
      .all()
      .map((row) => entrySchema.parse(row.entry));

  const tables = (): Table[] =>
    entries(like(entry.thing, `${SCORES_PREFIX}%`)).flatMap((held) =>
      held.about === 'scores' ? [held] : [],
    );

  return {
    write,
    pocketOf,

    /** Whether `account` is of a player who has ever signed in. */
    isKnown: (account: string): boolean => pocketHeld(account) !== null,

    /** Whether the cubon of ID `cubon` was ever granted to anybody. */
    isGranted: (cubon: string): boolean =>
      db.select().from(granted).where(eq(granted.cubon, cubon)).get() !==
      undefined,

    keepGranted: (cubon: string): void => {
      db.insert(granted).values({ cubon }).run();
    },

    /** The IDs of the cubons others have taken from `account` that it has yet to hear of. */
    takenFrom: (account: string): string[] =>
      db
        .select()
        .from(taken)
        .where(eq(taken.account, account))
        .orderBy(asc(taken.cubon))
        .all()
        .map(({ cubon }) => cubon),

    /** Who has yet to hear that the cubon of ID `cubon` is taken from them, null for nobody. */
    unheardBy: (cubon: string): string | null =>
      db.select().from(taken).where(eq(taken.cubon, cubon)).get()?.account ??
      null,

    /** Keeps that the cubon of ID `cubon` is taken from `account`, and from nobody before them. */
    keepTaken: (account: string, cubon: string): void => {
      db.insert(taken)
        .values({ account, cubon })
        .onConflictDoUpdate({ target: taken.cubon, set: { account } })
        .run();
    },

    dropTaken: (cubon: string): void => {
      db.delete(taken).where(eq(taken.cubon, cubon)).run();
    },

    /** The best scores recorded in the game a machine holds, best first. */
    bestAt: (at: ScoredAt): readonly Recorded[] => {
      const held = standing(scoresAt(at));
      return held?.about === 'scores' ? held.best : [];
    },

    /** The scores recorded in one game, on every machine that has held it. */
    wonIn: ({ text, version }: ToldGame): Recorded[] =>
      tables()
        .filter(
          (held) => held.text === text && held.version.major === version.major,
        )
        .flatMap(({ best }) => best),

    /** The tables of scores with one of `account`'s among them, oldest first. */
    scoredBy: (account: string): Table[] =>
      tables().filter(({ best }) =>
        best.some(({ player }) => player === account),
      ),

    /** Every entry, oldest first. */
    all: (): Entry[] => entries(),

    /** The entries that stand by `account`'s doing, as `doerOf` has it, oldest first. */
    doneBy: (account: string): Entry[] =>
      entries().filter((each) => doerOf(each) === account),

    /** Drops all that is kept of `account` beside the ledger's entries. */
    drop: (account: string): void => {
      for (const table of [gift, taxed, place, waiting, taken])
        db.delete(table).where(eq(table.account, account)).run();
    },

    /**
     * The entries `account`, null for nobody, is told of having those up to
     * `seq`, oldest first: everyone's written since, and always their own.
     */
    toldTo: (account: string | null, seq: number): Entry[] =>
      entries(
        or(
          and(gt(entry.seq, seq), notLike(entry.thing, `${POCKET_PREFIX}%`)),
          account === null
            ? undefined
            : eq(entry.thing, thingOf(emptyPocket(account))),
        ),
      ),

    /** Keeps the drawing pinned in the restroom of key `room`. */
    keepDrawn: (room: string, strokes: Drawing): void => {
      db.insert(drawn).values({ room, strokes }).run();
    },

    /** Has `strokes` hang in place of a player's own in the restroom of key `room`, or theirs again. */
    redraw: (room: string, strokes: Drawing | null): void => {
      db.update(drawn)
        .set({ redrawn: strokes })
        .where(eq(drawn.room, room))
        .run();
    },

    pinnedIn,

    /** What is drawn in the restroom of key `room` for anybody to see, null where nothing is. */
    drawnIn: (room: string): Drawing | null => {
      const row = db.select().from(drawn).where(eq(drawn.room, room)).get();
      if (row === undefined || pinnedIn(room)?.fate === 'hidden') return null;
      return strokesSchema.parse(row.redrawn ?? row.strokes);
    },

    /** Drops the drawing in the restroom of key `room`. */
    dropDrawn: (room: string): void => {
      db.delete(drawn).where(eq(drawn.room, room)).run();
    },

    /**
     * Today's gift for `account`, null where none is due, and when the next may
     * come at the earliest, for one who has had as many as they may.
     */
    giftFor: (
      account: string,
      now: number,
    ): { gift: Gift | null; from: number | null } => {
      const today = Math.floor(now / DAY_MS);
      const own = eq(gift.account, account);
      db.delete(gift)
        .where(and(own, lte(gift.day, today - GIFT_DAYS)))
        .run();
      const days = db
        .select()
        .from(gift)
        .where(own)
        .orderBy(asc(gift.day))
        .all()
        .map(({ day }) => day);
      const held = pocketHeld(account);
      const isFirst = held === null;
      const cubles = isFirst ? FIRST_GIFT : DAILY_GIFT;
      const isDue =
        days.length < GIFTS &&
        !days.includes(today) &&
        (held?.balance ?? 0) + cubles <= GIFTED_TO;
      if (isDue) {
        db.insert(gift).values({ account, day: today }).run();
        days.push(today);
      }
      const [oldest] = days;
      return {
        gift: isDue ? { cubles, isFirst } : null,
        from:
          oldest !== undefined && days.length >= GIFTS
            ? (oldest + GIFT_DAYS) * DAY_MS
            : null,
      };
    },

    /** How many times `account` paid the climbing tax in the hour before `now`. */
    taxesPaid: (account: string, now: number): number =>
      taxedAt(account, now).length,

    /** Has `account` have paid the climbing tax once more, at `now`. */
    keepTax: (account: string, now: number): void => {
      const at = [...taxedAt(account, now), now];
      db.insert(taxed)
        .values({ account, at })
        .onConflictDoUpdate({ target: taxed.account, set: { at } })
        .run();
    },

    /** Where `account` last was, if it ever was anywhere. */
    placeOf: (account: string): Place | null => {
      const row = db
        .select()
        .from(place)
        .where(eq(place.account, account))
        .get();
      return row === undefined ? null : placeSchema.parse(row);
    },

    /** Everybody who ever was anywhere. */
    placed: (): string[] =>
      db
        .select()
        .from(place)
        .all()
        .map(({ account }) => account),

    keepPlace: (account: string, at: Place): void => {
      db.insert(place)
        .values({ account, ...at })
        .onConflictDoUpdate({ target: place.account, set: at })
        .run();
    },

    /** Whether the cube key of `mark` is retired. */
    isRetired: (mark: string): boolean =>
      db.select().from(retired).where(eq(retired.mark, mark)).get() !==
      undefined,

    /** Retires the cube key of `mark`, as of `now`. */
    retire: (mark: string, now: number): void => {
      db.delete(retired).where(lte(retired.until, now)).run();
      const until = now + SESSION_MS;
      db.insert(retired)
        .values({ mark, until })
        .onConflictDoUpdate({ target: retired.mark, set: { until } })
        .run();
    },

    /** The death `account` has yet to watch through. */
    deathOf: (account: string): Death | null => {
      const row = db
        .select()
        .from(waiting)
        .where(eq(waiting.account, account))
        .get();
      return row === undefined ? null : deathSchema.parse(row.death);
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

/** The world's own ledger. */
export type WithLedger = { ledger: ServerLedger };

export type WithWrite = {
  /** Writes an entry, and has whoever it concerns told of it once it has held. */
  write: (writing: Writing) => void;
};

/** The ledger, and the one way to change what it tells of, inside one transaction. */
export type OpenLedger = WithLedger & WithWrite;
