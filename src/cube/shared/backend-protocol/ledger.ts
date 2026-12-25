import { z } from 'zod';

import { WITH_INK } from './drawing';
import { ROOM_KEY } from './presence';
import { BYTES_32, type Unnumbered } from './wire';

/** The most matches a matchbox is found with or filled to: one row of them, side by side in its drawer. */
export const MATCHBOX_HOLDS = 8;

/**
 * A matchbox a player carries, known by the room it was found in, and how many
 * matches are in it: with no upper bound, as a ledger may hold a box of more
 * than `MATCHBOX_HOLDS`, and an entry that does not parse is an error.
 */
const CARRIED_BOX = z.object({
  room: ROOM_KEY,
  matches: z.number().int().min(0),
});

export type Matchbox = z.infer<typeof CARRIED_BOX>;

const POINT = z.object({ u: z.number(), v: z.number() });

/** Where a room's sign hung when the room was bought. */
export const MOUNT = z.object({
  at: POINT,
  facing: POINT,
  onPost: z.boolean(),
});

/** Whole, and never below nothing. */
export const CUBLES = z.number().int().nonnegative();

/** Grows with every entry written, so that the later of two can be told. */
const WRITTEN = z.object({ seq: z.number().int().positive() });
const OF_ROOM = WRITTEN.extend({ room: ROOM_KEY });

/** One of the beats a room's happenings keep. */
const BEAT = z.number().int();

/**
 * Whose cubles made a thing what it is, how many, and when, in milliseconds
 * since the epoch: enough to undo it by.
 */
const RECEIPT = z.object({
  by: BYTES_32,
  paid: CUBLES,
  at: z.number().int().positive(),
});

export type Receipt = z.infer<typeof RECEIPT>;

<<<<<<< HEAD
/** What a purchase made of a room, which an entry written before receipts were does not say. */
const BOUGHT = OF_ROOM.extend({ receipt: RECEIPT.optional() });

/** A sheet of paper, by the room it was blown through and the beat it was in. */
const SHEET = z.object({ room: ROOM_KEY, beat: BEAT });

export type Sheet = z.infer<typeof SHEET>;

/** A pen a player carries, known by the room it was found in, and what it draws in: it never runs out. */
const CARRIED_PEN = WITH_INK.extend({ room: ROOM_KEY });

export type CarriedPen = z.infer<typeof CARRIED_PEN>;

=======
/**
 * What a purchase made of a room. An entry written before receipts were has
 * none, nor has a mannequin whose lighter deleted their data while it was out.
 */
const BOUGHT = OF_ROOM.extend({ receipt: RECEIPT.optional() });

>>>>>>> origin/claude/cube-player-traces-8EhGS
/**
 * How one lasting thing stands: a room's `find`, once taken, and how many
 * `matches` that was; a `room`, once sold, and the public ID it is sold to; a
 * room's `mannequin`, once lit — out, or back for good, posed as in the
<<<<<<< HEAD
 * lingering act of that `beat`; the last `sheet` picked up in a room, and the
 * beat it lay there in; a room's `pen`, once taken; the `drawing` pinned in a
 * restroom, and how many of the cubles paid for it are only `reserved`, until it
 * comes alive; a `player`'s balance, their matchboxes, in the order they found
 * or refilled them, their pens, in the order they found them, and the sheet they
 * hold.
=======
 * lingering act of that `beat`; a `player`'s balance and their matchboxes, in
 * the order they found or refilled them; or a thing `undone`, as it was before
 * anybody changed it, `thing` being what `thingOf` answers for the entry it
 * replaces.
>>>>>>> origin/claude/cube-player-traces-8EhGS
 *
 * Every entry is published in the repository, so there is one for each thing
 * players change and none for what leaves the world as it was: a trip, a
 * rising, a gift.
 */
export const ENTRY = z.discriminatedUnion('about', [
  BOUGHT.extend({
    about: z.literal('find'),
    matches: z.number().int().positive().optional(),
  }),
  BOUGHT.extend({
    about: z.literal('room'),
    owner: BYTES_32,
    mount: MOUNT,
  }),
  BOUGHT.extend({
    about: z.literal('mannequin'),
    beat: BEAT.nullable(),
  }),
  OF_ROOM.extend({
    about: z.literal('sheet'),
    beat: BEAT,
    receipt: RECEIPT,
  }),
  OF_ROOM.extend({ about: z.literal('pen'), receipt: RECEIPT }),
  OF_ROOM.extend({
    about: z.literal('drawing'),
    receipt: RECEIPT,
    reserved: CUBLES,
  }),
  WRITTEN.extend({
    about: z.literal('player'),
    player: BYTES_32,
    balance: CUBLES,
    matchboxes: z.array(CARRIED_BOX),
    pens: z.array(CARRIED_PEN).optional(),
    sheet: SHEET.optional(),
  }),
  WRITTEN.extend({ about: z.literal('undone'), thing: z.string().min(1) }),
]);

export type Entry = z.infer<typeof ENTRY>;

/** An entry as it is written, before the ledger numbers it. */
export type Writing = Unnumbered<Entry, 'seq'>;

/** Where the Worker answers with every entry, to anybody. */
export const LEDGER_PATH = '/ledger';

/** `GET /ledger`, and the file the nightly run leaves in the repository. */
export const ENTRIES = z.array(ENTRY);

/** Each thing's entry, by `thingOf`. */
export type Ledger = ReadonlyMap<string, Entry>;

/** The one thing `entry` is about: two entries with one answer replace each other. */
export function thingOf(entry: Writing): string {
  if (entry.about === 'undone') return entry.thing;
  return `${entry.about}/${entry.about === 'player' ? entry.player : entry.room}`;
}

/** What `thingOf` answers for a player's pocket begins so. */
export const POCKET_PREFIX = 'player/';

/** The player whose pocket `entry` is about, whom alone the server tells of it; null for what everybody is told. */
export function pocketOwnerOf(entry: Writing): string | null {
  const thing = thingOf(entry);
  return thing.startsWith(POCKET_PREFIX)
    ? thing.slice(POCKET_PREFIX.length)
    : null;
}

/** The player who made a thing what `entry` says it is; null where it does not say. */
export function doerOf(entry: Writing): string | null {
  switch (entry.about) {
    case 'player': {
      return entry.player;
    }
    // Named even where there is no receipt.
    case 'room': {
      return entry.owner;
    }
    case 'find':
    case 'mannequin': {
      return entry.receipt?.by ?? null;
    }
    case 'undone': {
      return null;
    }
    default: {
      return entry satisfies never;
    }
  }
}

/**
 * `ledger` with `entries` laid over it: of two about one thing the later
 * stands, in whichever order they come. With nothing later among them it is
 * `ledger` itself.
 */
export function overlaid(ledger: Ledger, entries: Iterable<Entry>): Ledger {
  let over: Map<string, Entry> | null = null;
  for (const entry of entries) {
    const thing = thingOf(entry);
    const stands = (over ?? ledger).get(thing);
    if (stands !== undefined && stands.seq >= entry.seq) continue;
    over ??= new Map(ledger);
    over.set(thing, entry);
  }
  return over ?? ledger;
}
