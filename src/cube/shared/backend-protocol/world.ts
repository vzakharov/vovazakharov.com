import { z } from 'zod';

import { cubonIdSchema, cubonSchema, takenSchema } from './cubon';
import { PIN_LICENCE, strokesSchema } from './drawing';
import { cublesSchema, entriesSchema, sheetSchema } from './ledger';
import { locationSchema, roomKeySchema } from './presence';
import {
  browserSchema,
  creatureNameSchema,
  pushKeySchema,
  wokenSchema,
} from './waking';
import { bytes32Schema, numberedSchema, type Unnumbered } from './wire';

/**
 * What a page asks of the world. `hello` opens every socket: the session of
<<<<<<< HEAD
 * whoever is signed in, and the last `seq` of the ledger the page starts
 * from. `take` has a room's find. `strike` spends a match of `box`, wherever
 * the player is, and `light` puts the one still burning to the room's
 * mannequin. `pick` pockets `what` a room has for drawing: the sheet of paper
 * that is blowing through it or the pen that lies there. `pin` hangs `sheet`,
 * one of theirs, in a restroom with `strokes` on it, under the `licence` they
 * have agreed to. `share` has a claim made on a `cubon` of theirs, which its
 * answer carries, and `claim` takes the cubon of another player's claim;
 * `follow` asks which room a cubon `taken` from them and redeemed is in, as a
 * sheet or a drawing, which is told once, and `heard` says that they know how
 * one taken from them stands. `redeem` has a cubon of theirs be a sheet of
 * paper, and them in a restroom with it. `go` takes the player to a room of
 * theirs, wherever they are, and `back` to where they were before a tax still
 * `owed`. `risen` says the player has watched their death through; `free` gives
 * cubles, where the server's world is a preview. `record` puts the score of the
 * play they were last at on the machine they sit at, whether it was lost or got
 * up from. `visit` takes the player to a `creature` that came alive out of a
 * drawing of theirs, the one they were last sent a push about where it names
 * none, which is free and done once, and its answer says which that is and in
 * what room; `woke` says they know of one and are not coming. `notify` has the
 * push service's `endpoint` of their browser be told when one wakes, or no more.
=======
 * whoever is signed in, and the last `seq` of the ledger the page starts from.
 * `take` has a room's find. `strike` spends a match of `box`, wherever the
 * player is, and `light` puts the one still burning to the room's mannequin.
 * `pick` pockets `what` a room has for drawing: the sheet of paper that is
 * blowing through it or the pen that lies there. `pin` hangs `sheet`, one of
 * theirs, in a restroom with `strokes` on it, under the `licence` they have
 * agreed to. `share` has a claim made on a `cubon` of theirs, which its answer
 * carries; `mark` says whether one `isShared`; and `claim` takes the cubon of
 * another player's claim. `follow` asks which room a cubon `taken` from them
 * and redeemed is in, as a sheet or a drawing, which is told once, and `heard`
 * says that they know how one taken from them stands. `redeem` has a cubon of
 * theirs be a sheet of paper, and them in a restroom with it. `go` takes the
 * player to a room of theirs, wherever they are, and `back` to where they were
 * before a tax still `owed`. `risen` says the player has watched their death
 * through; `free` gives cubles, where the server's world is a preview. `record`
 * puts the score of the play they were last at on the machine they sit at,
 * whether it was lost or got up from.
>>>>>>> origin/main
 */
export const commandSchema = z.discriminatedUnion('do', [
  numberedSchema.extend({
    do: z.literal('hello'),
    session: z.string().optional(),
    since: z.number().int().nonnegative(),
  }),
  numberedSchema.extend({ do: z.literal('buy'), room: roomKeySchema }),
  numberedSchema.extend({ do: z.literal('take'), room: roomKeySchema }),
  numberedSchema.extend({ do: z.literal('strike'), box: roomKeySchema }),
  numberedSchema.extend({
    do: z.literal('light'),
    room: roomKeySchema,
    box: roomKeySchema,
  }),
  numberedSchema.extend({
    do: z.literal('pick'),
    what: z.enum(['haunted-sheet', 'pen']),
    room: roomKeySchema,
  }),
  numberedSchema.extend({
    do: z.literal('pin'),
    room: roomKeySchema,
    sheet: sheetSchema,
    strokes: strokesSchema,
    licence: z.literal(PIN_LICENCE),
  }),
  numberedSchema.extend({ do: z.literal('share'), cubon: cubonSchema }),
  numberedSchema.extend({
    do: z.literal('mark'),
    cubon: cubonIdSchema,
    isShared: z.boolean(),
  }),
  numberedSchema.extend({ do: z.literal('claim'), claim: z.string() }),
  numberedSchema.extend({ do: z.literal('follow'), cubon: cubonIdSchema }),
  numberedSchema.extend({ do: z.literal('heard'), ...takenSchema.shape }),
  numberedSchema.extend({ do: z.literal('redeem'), cubon: cubonIdSchema }),
  numberedSchema.extend({ do: z.literal('go'), room: roomKeySchema }),
  numberedSchema.extend({ do: z.literal('back') }),
  numberedSchema.extend({ do: z.literal('risen') }),
  numberedSchema.extend({
    do: z.literal('free'),
    count: cublesSchema.positive(),
  }),
  numberedSchema.extend({ do: z.literal('record') }),
  numberedSchema.extend({
    do: z.literal('visit'),
    creature: creatureNameSchema.optional(),
  }),
  numberedSchema.extend({
    do: z.literal('woke'),
    creature: creatureNameSchema,
  }),
  numberedSchema.extend({
    do: z.literal('notify'),
    ...browserSchema.shape,
    isWanted: z.boolean(),
  }),
]);

export type Command = z.infer<typeof commandSchema>;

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
  /** The world cannot say where a cubon is, or has no creature to take them to. */
  'gone',
  'own-cubon',
  /** Its player has said that it is somebody else's to redeem. */
  'shared-cubon',
  /** A link gives a cubon to nobody who has one. */
  'one-cubon',
  /** A cubon's sheet is still to be pinned. */
  'one-sheet',
  /** The restroom is on a floor where a cubon's sheet is not good. */
  'too-high',
  /** A browser is told by a push service the server knows nothing of. */
  'no-push-service',
] as const;

export type Denial = (typeof DENIALS)[number];

/**
 * A death: where the body stood, where the being that killed it stood, and
 * when, in milliseconds since the epoch.
 */
export const deathSchema = z.object({
  pose: locationSchema,
  by: locationSchema,
  at: z.number(),
});

export type Death = z.infer<typeof deathSchema>;

/** What somebody may have died in. */
export type WithDeath = { death: Death | null };

/** What a player pays for with no press of theirs: turning up by an address, and coming back from a death. */
const TAXES = ['teleportation', 'resurrection'] as const;

export type Tax = (typeof TAXES)[number];

const pricedSchema = z.object({ price: cublesSchema.positive() });

/** What something costs, in cubles. */
export type Priced = z.infer<typeof pricedSchema>;

const taxedSchema = pricedSchema.extend({ on: z.enum(TAXES) });

/** A tax just paid. */
export type Taxed = z.infer<typeof taxedSchema>;

/** How long one who has turned up somewhere may still go back, before the tax on it is taken, in seconds. */
export const TAX_WAITS = 10;

const owedSchema = taxedSchema.extend({
  /** How long it still waits, in milliseconds. */
  waitsMs: z.number().nonnegative(),
  /** Where the player is brought back to if they would rather not pay; null for the island. */
  back: locationSchema.nullable(),
  /** Whether it is never to be taken, the way back being all that waits. */
  isWaived: z.boolean().optional(),
});

/** A tax that is yet to be taken. */
export type Owed = z.infer<typeof owedSchema>;

const giftSchema = z.object({
  cubles: cublesSchema.positive(),
  isFirst: z.boolean(),
});

/** Cubles given for showing up, `isFirst` where it was the first time ever. */
export type Gift = z.infer<typeof giftSchema>;

/** What a player is given on the first day ever, and on a later one. */
export const FIRST_GIFT = 400;
export const DAILY_GIFT = 100;
/** The most a gift may leave a player with: short of any room above floor 10. */
export const GIFTED_TO = 400;
/** Any limit on a player's gifts is on those of this many days in a row. */
export const GIFT_DAYS = 30;

/** How many a player set alight that have yet to kill them: a sin each, which a death by it atones for. */
const sinsSchema = z.object({ sins: z.number().int().nonnegative() });

/** What a player has yet to hear of the cubons others have taken from them. */
const takenFromSchema = z.object({ taken: takenSchema.array() });

/** Where somebody left: in the cube, or out on the island. */
export const lastPlaceSchema = z.union([locationSchema, z.literal('ashore')]);

export type LastPlace = z.infer<typeof lastPlaceSchema>;

const leavingSchema = z.object({
  /** Where in the cube the player left. */
  left: locationSchema.optional(),
  /** Whether a being hunts them, and so waits for a step off `left`. */
  isHunted: z.boolean().optional(),
  /** Whether they left out on the island. */
  isAshore: z.boolean().optional(),
});

/** How a player left, as they are told on coming back: nothing for one who has never been here. */
export type Leaving = z.infer<typeof leavingSchema>;

/**
 * What the world tells a page, a body's `Presence` aside. `welcome` says who
 * the session was good for. `entries` are everyone's but for players', which
 * go to that player alone, as do their `sins`, what is `taken` from them and
 * which creatures have `woken` out of their drawings whenever those change, any
 * tax they have paid, and the one they are `owed` for, null once it is not to
 * be.
 */
export const newsSchema = z.discriminatedUnion('news', [
  z.object({
    news: z.literal('answer'),
    ask: z.number(),
    denied: z.enum(DENIALS).optional(),
    /** The `claimText` a `share` asked for. */
    claim: z.string().optional(),
    /** The room a `follow` asked for, or a `visit` led to. */
    room: roomKeySchema.optional(),
    /** The one a `visit` led to. */
    creature: creatureNameSchema.optional(),
  }),
  sinsSchema.extend({
    news: z.literal('welcome'),
    player: bytes32Schema,
    /** The presence id of the page's own body, which a being's `prey` may name. */
    body: z.string(),
    /** A session to keep in place of the one the page said hello with. */
    session: z.string(),
    /** What was given for showing up today, where anything was. */
    gift: giftSchema.optional(),
    /**
     * When the next gift may come, in milliseconds since the epoch, for a
     * player who has had all of a month's.
     */
    giftsFrom: z.number().optional(),
    /** What the server signs a push by, for a browser to let it. */
    pushKey: pushKeySchema,
    ...takenFromSchema.shape,
    ...wokenSchema.shape,
    ...leavingSchema.shape,
  }),
  z.object({ news: z.literal('entries'), entries: entriesSchema }),
  z.object({ news: z.literal('death'), death: deathSchema }),
  sinsSchema.extend({ news: z.literal('sins') }),
  takenFromSchema.extend({ news: z.literal('taken') }),
  wokenSchema.extend({ news: z.literal('woken') }),
  z.object({ news: z.literal('owed'), owed: owedSchema.nullable() }),
  taxedSchema.extend({ news: z.literal('taxed') }),
]);

export type News = z.infer<typeof newsSchema>;
