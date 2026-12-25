import { z } from 'zod';

import { withInkSchema } from './drawing';
import { roomKeySchema } from './presence';
import { bytes32Schema, type Unnumbered } from './wire';

/** The most matches a matchbox is found with or filled to: one row of them, side by side in its drawer. */
export const MATCHBOX_HOLDS = 8;

/**
 * A matchbox a player carries, known by the room it was found in, and how many
 * matches are in it: with no upper bound, as a ledger may hold a box of more
 * than `MATCHBOX_HOLDS`, and an entry that does not parse is an error.
 */
const carriedBoxSchema = z.object({
  room: roomKeySchema,
  matches: z.number().int().min(0),
});

export type Matchbox = z.infer<typeof carriedBoxSchema>;

const pointSchema = z.object({ u: z.number(), v: z.number() });

/** Where a room's sign hung when the room was bought. */
export const mountSchema = z.object({
  at: pointSchema,
  facing: pointSchema,
  onPost: z.boolean(),
});

/** Whole, and never below nothing. */
export const cublesSchema = z.number().int().nonnegative();

/** Grows with every entry written, so that the later of two can be told. */
const writtenSchema = z.object({ seq: z.number().int().positive() });
const ofRoomSchema = writtenSchema.extend({ room: roomKeySchema });

/** One of the beats a room's happenings keep. */
const beatSchema = z.number().int();

/**
 * Whose cubles made a thing what it is, how many, and when, in milliseconds
 * since the epoch: enough to undo it by.
 */
const receiptSchema = z.object({
  by: bytes32Schema,
  paid: cublesSchema,
  at: z.number().int().positive(),
});

export type Receipt = z.infer<typeof receiptSchema>;

/**
 * What a purchase made of a room. An entry written before receipts were has
 * none, nor has a mannequin whose lighter deleted their data while it was out.
 */
const boughtSchema = ofRoomSchema.extend({ receipt: receiptSchema.optional() });

/** A haunted sheet of paper, by the room it was blown through and the beat it was in. */
export const sheetSchema = z.object({ room: roomKeySchema, beat: beatSchema });

export type Sheet = z.infer<typeof sheetSchema>;

/** A pen a player carries, known by the room it was found in. */
const carriedPenSchema = withInkSchema.extend({ room: roomKeySchema });

export type CarriedPen = z.infer<typeof carriedPenSchema>;

/**
 * How one lasting thing stands: a room's `find`, once taken, and how many
 * `matches` that was; a `room`, once sold, and the public ID it is sold to; a
 * room's `mannequin`, once lit — out, or back for good, posed as in the
 * lingering act of that `beat`; the last `haunted-sheet` picked up in a room,
 * and the beat it lay there in; a room's `pen`, once taken; the `drawing` pinned
 * in a restroom, and how many of the cubles paid for it are only `reserved`,
 * until it comes alive; a `player`'s balance, their matchboxes, in the order
 * they found or refilled them, their pens and their haunted sheets, in the order
 * they found them; or a thing `undone`, as it was before anybody changed it,
 * `thing` being what `thingOf` answers for the entry it replaces.
 *
 * Every entry is published in the repository, so there is one for each thing
 * players change and none for what leaves the world as it was: a trip, a
 * rising, a gift.
 */
export const entrySchema = z.discriminatedUnion('about', [
  boughtSchema.extend({
    about: z.literal('find'),
    matches: z.number().int().positive().optional(),
  }),
  boughtSchema.extend({
    about: z.literal('room'),
    owner: bytes32Schema,
    mount: mountSchema,
  }),
  boughtSchema.extend({
    about: z.literal('mannequin'),
    beat: beatSchema.nullable(),
  }),
  ofRoomSchema.extend({
    about: z.literal('haunted-sheet'),
    beat: beatSchema,
    receipt: receiptSchema,
  }),
  ofRoomSchema.extend({ about: z.literal('pen'), receipt: receiptSchema }),
  ofRoomSchema.extend({
    about: z.literal('drawing'),
    receipt: receiptSchema,
    reserved: cublesSchema,
  }),
  writtenSchema.extend({
    about: z.literal('player'),
    player: bytes32Schema,
    balance: cublesSchema,
    matchboxes: z.array(carriedBoxSchema),
    pens: z.array(carriedPenSchema).optional(),
    hauntedSheets: z.array(sheetSchema).optional(),
  }),
  writtenSchema.extend({
    about: z.literal('undone'),
    thing: z.string().min(1),
  }),
]);

export type Entry = z.infer<typeof entrySchema>;

type AboutReceipted<Each extends Entry> = Each extends unknown
  ? 'receipt' extends keyof Each
    ? Each['about']
    : never
  : never;

/** What cubles can make of the world, by what the entry with its receipt is about. */
export type Payable = AboutReceipted<Entry>;

/** An entry as it is written, before the ledger numbers it. */
export type Writing = Unnumbered<Entry, 'seq'>;

/** Where the Worker answers with every entry, to anybody. */
export const LEDGER_PATH = '/ledger';

/** `GET /ledger`, and the file the nightly run leaves in the repository. */
export const entriesSchema = z.array(entrySchema);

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
    case 'mannequin':
    case 'haunted-sheet':
    case 'pen':
    case 'drawing': {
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
