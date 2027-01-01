import { z } from 'zod';

<<<<<<< HEAD
import { strokesSchema } from './drawing';
import {
  cublesSchema,
  entriesSchema,
  mountSchema,
  sheetSchema,
} from './ledger';
=======
import { PIN_LICENCE, strokesSchema } from './drawing';
import { cublesSchema, entriesSchema, sheetSchema } from './ledger';
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
import { locationSchema, roomKeySchema } from './presence';
import { bytes32Schema, numberedSchema, type Unnumbered } from './wire';

/**
 * What a page asks of the world. `hello` opens every socket: the session of
 * whoever is signed in, and the last `seq` of the ledger the page starts
 * from. `take` has a room's find. `strike` spends a match of `box`, wherever
 * the player is, and `light` puts the one still burning to the room's
 * mannequin. `pick` pockets `what` a room has for drawing: the sheet of paper
 * that is blowing through it or the pen that lies there. `pin` hangs `sheet`,
 * one of theirs, in a restroom with `strokes` on it, under the `licence` they
 * have agreed to. `go` takes the player to a room of theirs, wherever they
 * are, and `back` to where they were before a tax still `owed`. `risen` says
 * the player has watched their death through; `free` gives cubles, where the
 * server's world is a preview. `record` puts the score of the play they were
 * last at on the machine they sit at, whether it was lost or got up from.
 */
export const commandSchema = z.discriminatedUnion('do', [
  numberedSchema.extend({
    do: z.literal('hello'),
    session: z.string().optional(),
    since: z.number().int().nonnegative(),
  }),
<<<<<<< HEAD
  numberedSchema.extend({
    do: z.literal('buy'),
    room: roomKeySchema,
    mount: mountSchema,
  }),
=======
  numberedSchema.extend({ do: z.literal('buy'), room: roomKeySchema }),
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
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
<<<<<<< HEAD
=======
    licence: z.literal(PIN_LICENCE),
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b
  }),
  numberedSchema.extend({ do: z.literal('go'), room: roomKeySchema }),
  numberedSchema.extend({ do: z.literal('back') }),
  numberedSchema.extend({ do: z.literal('risen') }),
  numberedSchema.extend({
    do: z.literal('free'),
    count: cublesSchema.positive(),
  }),
  numberedSchema.extend({ do: z.literal('record') }),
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
});

/** A tax that is yet to be taken. */
export type Owed = z.infer<typeof owedSchema>;

const giftSchema = z.object({
  cubles: cublesSchema.positive(),
  isFirst: z.boolean(),
});

/** Cubles given for showing up, `isFirst` where it was the first time ever. */
export type Gift = z.infer<typeof giftSchema>;
<<<<<<< HEAD
=======

/** What a player is given on the first day ever, and on a later one. */
export const FIRST_GIFT = 400;
export const DAILY_GIFT = 100;
/** The most a gift may leave a player with: short of any room above floor 10. */
export const GIFTED_TO = 400;
/** The most gifts a player may have is counted over any this many days in a row. */
export const GIFT_DAYS = 30;
>>>>>>> 23d235f0d93fcb5334b2fbb6d716adeec7fa607b

/** How many a player set alight that have yet to kill them: a sin each, which a death by it atones for. */
const sinsSchema = z.object({ sins: z.number().int().nonnegative() });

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
 * go to that player alone, as do their `sins` whenever those change, any tax
 * they have paid, and the one they are `owed` for, null once it is not to be.
 */
export const newsSchema = z.discriminatedUnion('news', [
  z.object({
    news: z.literal('answer'),
    ask: z.number(),
    denied: z.enum(DENIALS).optional(),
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
    ...leavingSchema.shape,
  }),
  z.object({ news: z.literal('entries'), entries: entriesSchema }),
  z.object({ news: z.literal('death'), death: deathSchema }),
  sinsSchema.extend({ news: z.literal('sins') }),
  z.object({ news: z.literal('owed'), owed: owedSchema.nullable() }),
  taxedSchema.extend({ news: z.literal('taxed') }),
]);

export type News = z.infer<typeof newsSchema>;
