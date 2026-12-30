import { z } from 'zod';

import { LISTED, type WithScore } from '@/arcade/shared/scores';

import { base64url } from './base64url';
<<<<<<< ours
import { cubonIdSchema, cubonSchema } from './cubon';
=======
>>>>>>> theirs
import { PIN_LICENCE, tendedSchema, withInkSchema } from './drawing';
import { roomKeySchema } from './presence';
import { machineSchema, seedSchema, sentenceSchema } from './seat';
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

/** Whole, and never below nothing. */
export const cublesSchema = z.number().int().nonnegative();

/** A score a player has put on a machine, and the seed of the play it was made in. */
const recordedSchema = z.object({
  player: bytes32Schema,
  score: z.number().int().positive(),
  seed: seedSchema,
}) satisfies z.ZodType<WithScore>;

export type Recorded = z.infer<typeof recordedSchema>;

/** What putting a score on an arcade machine costs, in whole cubles, the same on every floor. */
export const SCORE_PRICE = 9;

const countedSchema = z.number().int().nonnegative();

/** A game: what `text` says in that `version` of the language. */
const toldGameSchema = z.object({
  text: sentenceSchema,
  version: z.object({ major: countedSchema, minor: countedSchema }),
});

export type ToldGame = z.infer<typeof toldGameSchema>;

/** What a table of scores is of: a machine, and the game it held when they were recorded. */
const scoredSchema = toldGameSchema.extend({ machine: machineSchema });

export type ScoredAt = z.infer<typeof scoredSchema>;

/** Grows with every entry written, so that the later of two can be told. */
const writtenSchema = z.object({ seq: z.number().int().positive() });
const ofRoomSchema = writtenSchema.extend({ room: roomKeySchema });

/** What a room's sale leaves of it: whose it is, by public ID, and its turn among the rooms sold. */
const lotSchema = writtenSchema.extend({ owner: bytes32Schema });

/** The rooms anybody has bought, by `roomKey`. */
export type Sold = ReadonlyMap<string, z.infer<typeof lotSchema>>;

export type WithSold = { sold: Sold };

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

/** Whom a receipt names where nobody may be named: the public ID of no player. */
export const NOBODYS_ID = base64url(new Uint8Array(32));

/**
 * What a purchase made of a room. An entry written before receipts were has
 * none, nor has a mannequin whose lighter deleted their data while it was out.
 */
const boughtSchema = ofRoomSchema.extend({ receipt: receiptSchema.optional() });

/** A haunted sheet of paper, by the room it was blown through and the beat it was in. */
export const sheetSchema = z.object({ room: roomKeySchema, beat: beatSchema });

export type Sheet = z.infer<typeof sheetSchema>;
<<<<<<< ours

/**
 * A sheet of paper a player carries. One a cubon was redeemed for has that
 * `cubon`: it is drawn on with the pens the cubon came with, and pinned for
 * nothing. It is known by the restroom its player was brought to and no beat of
 * that room's.
 */
const carriedSheetSchema = sheetSchema.extend({
  cubon: cubonIdSchema.optional(),
});

export type CarriedSheet = z.infer<typeof carriedSheetSchema>;
=======
>>>>>>> theirs

/** A pen a player carries, known by the room it was found in. */
const carriedPenSchema = withInkSchema.extend({ room: roomKeySchema });

export type CarriedPen = z.infer<typeof carriedPenSchema>;

/**
 * A drawing pinned in a restroom, what has become of it since, and how many of
 * the cubles paid for it are only `reserved`: all of them until a creature climbs
 * out of it, and none from then on. A creature's, its lines being in the code,
 * hangs as nobody's once its player's data is gone, or where no player pinned
 * it. One pinned before its player was asked for a `licence` has none. One
 * pinned for nothing has the `cubon` that paid for it.
 */
const hungDrawingSchema = ofRoomSchema.extend({
  ...tendedSchema.shape,
  about: z.literal('drawing'),
  receipt: receiptSchema,
  reserved: cublesSchema,
  licence: z.literal(PIN_LICENCE).optional(),
  cubon: cubonIdSchema.optional(),
});

export type Hung = z.infer<typeof hungDrawingSchema>;

/**
 * How one lasting thing stands: a room's `find`, once taken, and how many
 * `matches` that was; a `room`, once sold, and the public ID it is sold to; a
 * room's `mannequin`, once lit — out, or back for good, posed as in the
 * lingering act of that `beat`; the last `haunted-sheet` picked up in a room,
 * and the beat it lay there in; a room's `pen`, once taken; a `drawing`, as
<<<<<<< ours
 * `HUNG_DRAWING` has it; a `player`'s balance, their matchboxes, in the order
 * they found or refilled them, their pens, their haunted sheets and their
 * cubons, in the order they came by them; the best `scores` recorded at an
 * arcade machine in one game, for another the machine comes to hold has its own,
 * each under the public ID of the player who won it; or a thing `undone`, as it
 * was before anybody changed it, `thing` being what `thingOf` answers for the
 * entry it replaces.
=======
 * `Hung` has it; a `player`'s balance, their matchboxes, in the order
 * they found or refilled them, their pens and their haunted sheets, in the order
 * they found them; the best `scores` recorded at an arcade machine in one game,
 * for another the machine comes to hold has its own, each under the public ID of
 * the player who won it; or a thing `undone`, as it was before anybody changed
 * it, `thing` being what `thingOf` answers for the entry it replaces.
>>>>>>> theirs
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
  boughtSchema.extend({ ...lotSchema.shape, about: z.literal('room') }),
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
  hungDrawingSchema,
  writtenSchema.extend({
    about: z.literal('player'),
    player: bytes32Schema,
    balance: cublesSchema,
    matchboxes: z.array(carriedBoxSchema),
    pens: z.array(carriedPenSchema).optional(),
<<<<<<< ours
    hauntedSheets: z.array(carriedSheetSchema).optional(),
    cubons: z.array(cubonSchema).optional(),
=======
    hauntedSheets: z.array(sheetSchema).optional(),
>>>>>>> theirs
  }),
  writtenSchema.extend({
    ...scoredSchema.shape,
    about: z.literal('scores'),
    best: z.array(recordedSchema).max(LISTED),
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

/** What `thingOf` answers for a table of scores begins so. */
export const SCORES_PREFIX = 'scores/';

/** What `thingOf` answers for a table of scores: the same in every minor part of the version, by which a sentence says one game. */
export const scoresAt = ({ machine, text, version }: ScoredAt): string =>
  `${SCORES_PREFIX}${machine}/${String(version.major)}/${text}`;

/** The one thing `entry` is about: two entries with one answer replace each other. */
export function thingOf(entry: Writing): string {
  if (entry.about === 'undone') return entry.thing;
  if (entry.about === 'scores') return scoresAt(entry);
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

/** Whether `entry` is about a table of scores, one undone included. */
export const isOfScores = (entry: Writing): boolean =>
  thingOf(entry).startsWith(SCORES_PREFIX);

/** The one player who made a thing what `entry` says it is; null where it does not say, or says it of several. */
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
    case 'scores':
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
