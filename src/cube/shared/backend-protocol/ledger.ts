import { z } from 'zod';

import { LISTED, type WithScore } from '@/arcade/shared/scores';

import { ROOM_KEY } from './presence';
import { MACHINE, SEED, SENTENCE } from './seat';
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

/** What a room's sale leaves of it: whose it is, by public ID, and its sign. */
const LOT = z.object({ owner: BYTES_32, mount: MOUNT });

/** The rooms anybody has bought, by `roomKey`. */
export type Sold = ReadonlyMap<string, z.infer<typeof LOT>>;

export type WithSold = { sold: Sold };

/** Whole, and never below nothing. */
export const CUBLES = z.number().int().nonnegative();

/** A score a player has put on a machine, and the seed of the play it was made in. */
const RECORDED = z.object({
  player: BYTES_32,
  score: z.number().int().positive(),
  seed: SEED,
}) satisfies z.ZodType<WithScore>;

export type Recorded = z.infer<typeof RECORDED>;

/** What putting a score on an arcade machine costs, in whole cubles, the same on every floor. */
export const SCORE_PRICE = 9;

const COUNTED = z.number().int().nonnegative();

/** A game: what `text` says in that `version` of the language. */
const TOLD_GAME = z.object({
  text: SENTENCE,
  version: z.object({ major: COUNTED, minor: COUNTED }),
});

export type ToldGame = z.infer<typeof TOLD_GAME>;

/** What a table of scores is of: a machine, and the game it held when they were recorded. */
const SCORED = TOLD_GAME.extend({ machine: MACHINE });

export type ScoredAt = z.infer<typeof SCORED>;

/** Grows with every entry written, so that the later of two can be told. */
const WRITTEN = z.object({ seq: z.number().int().positive() });
const OF_ROOM = WRITTEN.extend({ room: ROOM_KEY });

/**
<<<<<<< HEAD
 * How one lasting thing stands: a room's `find`, once taken; a `room`,
 * once sold, and the public ID it is sold to; a room's `mannequin`, once lit —
 * out, or back for good, posed as in the lingering act of that `beat`; a
 * `player`'s balance and their matchboxes, in the order they found or refilled
 * them; the best `scores` recorded at an arcade machine in one game, for another
 * the machine comes to hold has its own, each under the public ID of the player
 * who won it, which it keeps, as a room does, once nobody goes by that any more.
=======
 * Whose cubles made a thing what it is, how many, and when, in milliseconds
 * since the epoch: enough to undo it by.
 */
const RECEIPT = z.object({
  by: BYTES_32,
  paid: CUBLES,
  at: z.number().int().positive(),
});

export type Receipt = z.infer<typeof RECEIPT>;

/**
 * What a purchase made of a room. An entry written before receipts were has
 * none, nor has a mannequin whose lighter deleted their data while it was out.
 */
const BOUGHT = OF_ROOM.extend({ receipt: RECEIPT.optional() });

/**
 * How one lasting thing stands: a room's `find`, once taken, and how many
 * `matches` that was; a `room`, once sold, and the public ID it is sold to; a
 * room's `mannequin`, once lit — out, or back for good, posed as in the
 * lingering act of that `beat`; a `player`'s balance and their matchboxes, in
 * the order they found or refilled them; or a thing `undone`, as it was before
 * anybody changed it, `thing` being what `thingOf` answers for the entry it
 * replaces.
>>>>>>> origin/main
 *
 * Every entry is published in the repository.
 */
export const ENTRY = z.discriminatedUnion('about', [
<<<<<<< HEAD
  OF_ROOM.extend({ about: z.literal('find') }),
  OF_ROOM.extend({ ...LOT.shape, about: z.literal('room') }),
  OF_ROOM.extend({
=======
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
>>>>>>> origin/main
    about: z.literal('mannequin'),
    beat: z.number().int().nullable(),
  }),
  WRITTEN.extend({
    about: z.literal('player'),
    player: BYTES_32,
    balance: CUBLES,
    matchboxes: z.array(CARRIED_BOX),
  }),
<<<<<<< HEAD
  WRITTEN.extend({
    ...SCORED.shape,
    about: z.literal('scores'),
    best: z.array(RECORDED).max(LISTED),
  }),
=======
  WRITTEN.extend({ about: z.literal('undone'), thing: z.string().min(1) }),
>>>>>>> origin/main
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

/** What `thingOf` answers for a table of scores: the same in every minor part of the version, by which a sentence says one game. */
export const scoresAt = ({ machine, text, version }: ScoredAt): string =>
  `scores/${machine}/${String(version.major)}/${text}`;

/** The one thing `entry` is about: two entries with one answer replace each other. */
export function thingOf(entry: Writing): string {
<<<<<<< HEAD
  if (entry.about === 'scores') return scoresAt(entry);
  return `${entry.about}/${entry.about === 'player' ? entry.player : entry.room}`;
}
=======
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
>>>>>>> origin/main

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
