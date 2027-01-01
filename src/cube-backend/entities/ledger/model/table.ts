import {
  integer,
  primaryKey,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core';

import type {
  Death,
  Drawing,
  Entry,
  Location,
} from '@/cube/shared/backend-protocol';

// The tables of the world every player shares, each account named by its
// public ID. `pnpm db:cube:codegen` writes their migrations from here.

/** The ledger, which is published: one row for each thing it is about. */
export const entry = sqliteTable('entry', {
  /** What the row is about, by `thingOf`. */
  thing: text().primaryKey(),
  seq: integer().notNull().unique(),
  entry: text({ mode: 'json' }).$type<Entry>().notNull(),
});

/**
 * The strokes of each drawing the ledger has: beside it, since the ledger is
 * copied to the repository for good and loaded whole by every page.
 */
export const drawn = sqliteTable('drawn', {
  /** The restroom it hangs in, by its key. */
  room: text().primaryKey(),
  /** The player's own, which nobody is shown while there are others. */
  strokes: text({ mode: 'json' }).$type<Drawing>().notNull(),
  /** Those that hang in their place, null where they hang themselves. */
  redrawn: text({ mode: 'json' }).$type<Drawing>(),
});

// What only the server knows of a player.

/** The UTC days each player was given cubles on lately, in days since the epoch. */
export const gift = sqliteTable(
  'gift',
  {
    account: text().notNull(),
    day: integer().notNull(),
  },
  ({ account, day }) => [primaryKey({ columns: [account, day] })],
);

/** When each player paid the climbing teleportation tax lately, in milliseconds since the epoch, oldest first. */
export const taxed = sqliteTable('taxed', {
  account: text().primaryKey(),
  at: text({ mode: 'json' }).$type<number[]>().notNull(),
});

/** Where each signed-in player last was. */
export const place = sqliteTable('place', {
  account: text().primaryKey(),
  pose: text({ mode: 'json' }).$type<Location>().notNull(),
  /** Out on the island, `pose` being the doorway back in. */
  ashore: integer({ mode: 'boolean' }).notNull(),
});

/** The marks of the cube keys retired, each until no session of its can be left. */
export const retired = sqliteTable('retired', {
  mark: text().primaryKey(),
  /** In milliseconds since the epoch. */
  until: integer().notNull(),
});

/** Every cubon ever granted, by its ID, so that none is granted twice. */
export const granted = sqliteTable('granted', { cubon: text().primaryKey() });

/** The cubons somebody has taken by a link, each by its ID, until `account`, whoever passed it on last, has heard that it is redeemed. */
export const taken = sqliteTable('taken', {
  cubon: text().primaryKey(),
  account: text().notNull(),
  isRedeemed: integer({ mode: 'boolean' }).notNull(),
  /** Whether `account` has heard how it stands: redeemed, or only taken. */
  isHeard: integer({ mode: 'boolean' }).notNull(),
});

/** The creatures that came alive out of players' drawings, each until its player has come to see it, or a page has told them of it. */
export const woken = sqliteTable('woken', {
  /** The name its code goes by. */
  creature: text().primaryKey(),
  account: text().notNull(),
  /** When it came alive, in milliseconds since the epoch. */
  aliveAt: integer().notNull(),
  /** When the push about it that was sent last ran out, or will; null for none sent. */
  pushedUntil: integer(),
  /** Whether a browser has shown one. */
  isShown: integer({ mode: 'boolean' }).notNull(),
});

/** The browsers their players are told by, each by the address its push service gave it. */
export const notified = sqliteTable('notified', {
  endpoint: text().primaryKey(),
  /** Whoever was signed in there last. */
  account: text().notNull(),
  /** When they last were, in milliseconds since the epoch. */
  seenAt: integer().notNull(),
});

/** The one key pushes are signed by, which browsers hold the server to. */
export const pushKey = sqliteTable('push_key', {
  publicKey: text().primaryKey(),
  privateKey: text({ mode: 'json' }).$type<JsonWebKey>().notNull(),
});

/** The deaths their players have yet to watch through. */
export const waiting = sqliteTable('waiting', {
  account: text().primaryKey(),
  death: text({ mode: 'json' }).$type<Death>().notNull(),
});
