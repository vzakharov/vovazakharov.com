import { z } from 'zod';

import { CUBON, CUBON_ID } from './cubon';
import { PIN_LICENCE, STROKES } from './drawing';
import { CUBLES, ENTRIES, MOUNT, SHEET } from './ledger';
import { LOCATION, ROOM_KEY } from './presence';
import { BYTES_32, NUMBERED, type Unnumbered } from './wire';

/**
 * What a page asks of the world. `hello` opens every socket: the session of
 * whoever is signed in, and the last `seq` of the ledger the page starts
 * from. `take` has a room's find. `strike` spends a match of `box`, wherever
 * the player is, and `light` puts the one still burning to the room's
 * mannequin. `pick` pockets `what` a room has for drawing: the sheet of paper
 * that is blowing through it or the pen that lies there. `pin` hangs `sheet`,
 * one of theirs, in a restroom with `strokes` on it, under the `licence` they
<<<<<<< HEAD
 * have agreed to. `share` has a claim made on a `cubon` of theirs, which its
 * answer carries, and `claim` takes the cubon of another player's claim;
 * `follow` asks which room a cubon somebody has `taken` from them is in by
 * now, which is told once, and `heard` says that they know it is taken.
 * `redeem` has a cubon of theirs be a sheet of paper, and them in a restroom
 * with it. `go` takes the player to a room of theirs, wherever they are, and
 * `back` to where they were before a tax still `owed`. `risen` says the player
 * has watched their death through; `free` gives cubles, where the server's
 * world is a preview. `record` puts the score of the play they were last at on
 * the machine they sit at, whether it was lost or got up from.
=======
 * have agreed to. `go` takes the player to a room of theirs, wherever they
 * are, and `back` to where they were before a tax still `owed`. `risen` says
 * the player has watched their death through; `free` gives cubles, where the
 * server's world is a preview. `record` puts the score of the play they were
 * last at on the machine they sit at, whether it was lost or got up from.
>>>>>>> origin/claude/creatures-roam-xqpryp
 */
export const COMMAND = z.discriminatedUnion('do', [
  NUMBERED.extend({
    do: z.literal('hello'),
    session: z.string().optional(),
    since: z.number().int().nonnegative(),
  }),
  NUMBERED.extend({ do: z.literal('buy'), room: ROOM_KEY, mount: MOUNT }),
  NUMBERED.extend({ do: z.literal('take'), room: ROOM_KEY }),
  NUMBERED.extend({ do: z.literal('strike'), box: ROOM_KEY }),
  NUMBERED.extend({ do: z.literal('light'), room: ROOM_KEY, box: ROOM_KEY }),
  NUMBERED.extend({
    do: z.literal('pick'),
    what: z.enum(['haunted-sheet', 'pen']),
    room: ROOM_KEY,
  }),
  NUMBERED.extend({
    do: z.literal('pin'),
    room: ROOM_KEY,
    sheet: SHEET,
    strokes: STROKES,
    licence: z.literal(PIN_LICENCE),
  }),
  NUMBERED.extend({ do: z.literal('share'), cubon: CUBON }),
  NUMBERED.extend({ do: z.literal('claim'), claim: z.string() }),
  NUMBERED.extend({ do: z.literal('follow'), cubon: CUBON_ID }),
  NUMBERED.extend({ do: z.literal('heard'), cubon: CUBON_ID }),
  NUMBERED.extend({ do: z.literal('redeem'), cubon: CUBON_ID }),
  NUMBERED.extend({ do: z.literal('go'), room: ROOM_KEY }),
  NUMBERED.extend({ do: z.literal('back') }),
  NUMBERED.extend({ do: z.literal('risen') }),
  NUMBERED.extend({ do: z.literal('free'), count: CUBLES.positive() }),
  NUMBERED.extend({ do: z.literal('record') }),
]);

export type Command = z.infer<typeof COMMAND>;

/** A command as the page states it, before the socket numbers it. */
export type Asked = Unnumbered<Command, 'ask'>;

/** Where a preview's Worker empties its world, for anybody who asks. */
export const RESET_PATH = '/reset';

/** How long a match burns once struck, in seconds. */
export const MATCH_BURNS_FOR = 10;

/** Why the world did not do what a page asked. */
const DENIALS = [
  'signed-out',
  'short',
  'sold',
  'nothing-there',
  'no-match',
  'no-box',
  'full',
  'empty',
  'no-sheet',
  'no-pen',
  'hung',
  'too-far',
  'dead',
  'not-yours',
  'not-here',
  /** What was played came to no score: it goes on, or was no such game. */
  'no-score',
  /** The machine has as many better scores as it holds. */
  'no-place',
  'no-cubon',
  /** Whoever gave the cubon away holds it no more. */
  'claimed',
  /** The world cannot say where a cubon is. */
  'gone',
  'own-cubon',
  /** A link gives a cubon to nobody who has one. */
  'one-cubon',
  /** A cubon's sheet is still to be pinned. */
  'one-sheet',
  /** The restroom is on a floor where a cubon's sheet is not good. */
  'too-high',
] as const;

export type Denial = (typeof DENIALS)[number];

/**
 * A death: where the body stood, where the being that killed it stood, and
 * when, in milliseconds since the epoch.
 */
export const DEATH = z.object({
  pose: LOCATION,
  by: LOCATION,
  at: z.number(),
});

export type Death = z.infer<typeof DEATH>;

/** What somebody may have died in. */
export type WithDeath = { death: Death | null };

/** What a player pays for with no press of theirs: turning up by an address, and coming back from a death. */
const TAXES = ['teleportation', 'resurrection'] as const;

export type Tax = (typeof TAXES)[number];

const PRICED = z.object({ price: CUBLES.positive() });

/** What something costs, in cubles. */
export type Priced = z.infer<typeof PRICED>;

const TAXED = PRICED.extend({ on: z.enum(TAXES) });

/** A tax just paid. */
export type Taxed = z.infer<typeof TAXED>;

/** How long one who has turned up somewhere may still go back, before the tax on it is taken, in seconds. */
export const TAX_WAITS = 10;

const OWED = TAXED.extend({
  /** How long it still waits, in milliseconds. */
  waitsMs: z.number().nonnegative(),
  /** Where the player is brought back to if they would rather not pay; null for the island. */
  back: LOCATION.nullable(),
  /** Whether it is never to be taken, the way back being all that waits. */
  isWaived: z.boolean().optional(),
});

/** A tax that is yet to be taken. */
export type Owed = z.infer<typeof OWED>;

const GIFT = z.object({ cubles: CUBLES.positive(), isFirst: z.boolean() });

/** Cubles given for showing up, `isFirst` where it was the first time ever. */
export type Gift = z.infer<typeof GIFT>;

/** How many a player set alight that have yet to kill them: a sin each, which a death by it atones for. */
const SINS = z.object({ sins: z.number().int().nonnegative() });

/** The IDs of the cubons others have taken from a player that they have yet to hear of. */
const TAKEN = z.object({ taken: CUBON_ID.array() });

/** Where somebody left: in the cube, or out on the island. */
export const LAST_PLACE = z.union([LOCATION, z.literal('ashore')]);

export type LastPlace = z.infer<typeof LAST_PLACE>;

const LEAVING = z.object({
  /** Where in the cube the player left. */
  left: LOCATION.optional(),
  /** Whether a being hunts them, and so waits for a step off `left`. */
  isHunted: z.boolean().optional(),
  /** Whether they left out on the island. */
  isAshore: z.boolean().optional(),
});

/** How a player left, as they are told on coming back: nothing for one who has never been here. */
export type Leaving = z.infer<typeof LEAVING>;

/**
 * What the world tells a page, a body's `PRESENCE` aside. `welcome` says who
 * the session was good for. `entries` are everyone's but for players', which
 * go to that player alone, as do their `sins` and what is `taken` from them
 * whenever those change, any tax they have paid, and the one they are `owed`
 * for, null once it is not to be.
 */
export const NEWS = z.discriminatedUnion('news', [
  z.object({
    news: z.literal('answer'),
    ask: z.number(),
    denied: z.enum(DENIALS).optional(),
    /** The `claimText` a `share` asked for. */
    claim: z.string().optional(),
    /** The room a `follow` asked for. */
    room: ROOM_KEY.optional(),
  }),
  SINS.extend({
    news: z.literal('welcome'),
    player: BYTES_32,
    /** The presence id of the page's own body, which a being's `prey` may name. */
    body: z.string(),
    /** A session to keep in place of the one the page said hello with. */
    session: z.string(),
    /** What was given for showing up today, where anything was. */
    gift: GIFT.optional(),
    /**
     * When the next gift may come, in milliseconds since the epoch, for a
     * player who has had all of a month's.
     */
    giftsFrom: z.number().optional(),
    ...TAKEN.shape,
    ...LEAVING.shape,
  }),
  z.object({ news: z.literal('entries'), entries: ENTRIES }),
  z.object({ news: z.literal('death'), death: DEATH }),
  SINS.extend({ news: z.literal('sins') }),
  TAKEN.extend({ news: z.literal('taken') }),
  z.object({ news: z.literal('owed'), owed: OWED.nullable() }),
  TAXED.extend({ news: z.literal('taxed') }),
]);

export type News = z.infer<typeof NEWS>;
