import { z } from 'zod';

import { CUBLES, ENTRIES, MOUNT } from './ledger';
import { LOCATION, ROOM_KEY } from './presence';
import { BYTES_32 } from './wire';

/** A command's own number, which its answer carries back. */
const ASKED = z.object({ ask: z.number().int().nonnegative() });

/**
 * What a page asks of the world. `hello` opens every socket: the session of
 * whoever is signed in, and the last `seq` of the ledger the page starts
 * from. `take` has a room's find, loose matches going `into` the matchbox in
 * hand where one is. `strike` spends a match of `box`, wherever the player is,
 * and `light` puts the one still burning to the room's mannequin. `go` takes
 * the player to a room of theirs, wherever they are. `risen` says the player
 * has watched their death through; `free` gives cubles, where the server's
 * world is a preview.
 */
export const COMMAND = z.discriminatedUnion('do', [
  ASKED.extend({
    do: z.literal('hello'),
    session: z.string().optional(),
    since: z.number().int().nonnegative(),
  }),
  ASKED.extend({ do: z.literal('buy'), room: ROOM_KEY, mount: MOUNT }),
  ASKED.extend({
    do: z.literal('take'),
    room: ROOM_KEY,
    into: ROOM_KEY.optional(),
  }),
  ASKED.extend({ do: z.literal('strike'), box: ROOM_KEY }),
  ASKED.extend({ do: z.literal('light'), room: ROOM_KEY, box: ROOM_KEY }),
  ASKED.extend({ do: z.literal('go'), room: ROOM_KEY }),
  ASKED.extend({ do: z.literal('risen') }),
  ASKED.extend({ do: z.literal('free'), count: CUBLES.positive() }),
]);

export type Command = z.infer<typeof COMMAND>;

type Unnumbered<Each> = Each extends Command ? Omit<Each, 'ask'> : never;

/** A command as the page states it, before the socket numbers it. */
export type Asked = Unnumbered<Command>;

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
  'too-far',
  'dead',
  'not-yours',
  'stood-by',
  'not-here',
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

/** How many a player set alight that have yet to kill them: a sin each, which a death by it atones for. */
const SINS = z.object({ sins: z.number().int().nonnegative() });

/**
 * What the world tells a page, a body's `PRESENCE` aside. `welcome` says who
 * the session was good for. `entries` are everyone's but for players', which
 * go to that player alone, as do their `sins` whenever those change.
 */
export const NEWS = z.discriminatedUnion('news', [
  z.object({
    news: z.literal('answer'),
    ask: z.number(),
    denied: z.enum(DENIALS).optional(),
  }),
  SINS.extend({
    news: z.literal('welcome'),
    player: BYTES_32,
    /** The presence id of the page's own body, which a being's `prey` may name. */
    body: z.string(),
    /** A session to keep in place of the one the page said hello with. */
    session: z.string(),
    /** Cubles given for showing up today, where any were. */
    gift: CUBLES.optional(),
    /**
     * When the next gift may come, in milliseconds since the epoch, for a
     * player who has had all of a month's.
     */
    giftsFrom: z.number().optional(),
    /** Where the player left, where a being that hunts them stands by. */
    left: LOCATION.optional(),
  }),
  z.object({ news: z.literal('entries'), entries: ENTRIES }),
  z.object({ news: z.literal('death'), death: DEATH }),
  SINS.extend({ news: z.literal('sins') }),
  /** What the page's player has just paid for turning up by an address. */
  z.object({ news: z.literal('taxed'), tax: CUBLES.positive() }),
]);

export type News = z.infer<typeof NEWS>;
