import { z } from 'zod';

import { LOCATION, ROOM_KEY } from './presence';

/** What a player can carry. */
export const ITEMS = ['matchbox'] as const;

/** How many matches a matchbox is found with. */
export const MATCHES = 100;

/** An item carried: which it is, and how much of it is left. */
export const CARRIED_ITEM = z.object({
  item: z.enum(ITEMS),
  left: z.number().int().nonnegative(),
});

export type Carried = z.infer<typeof CARRIED_ITEM>;

const POINT = z.object({ u: z.number(), v: z.number() });

/** Where a room's sign hung when the room was bought. */
export const MOUNT = z.object({
  at: POINT,
  facing: POINT,
  onPost: z.boolean(),
});

const CUBLES = z.number().int().nonnegative();

const CHANGED = z.object({
  /** Grows with every change, so a page knows which it has. */
  seq: z.number().int().positive(),
  room: ROOM_KEY,
});

/**
 * A lasting change a player made to the world: a matchbox `taken` from a
 * room, a room `sold`, a room's mannequin `gone` running, or `settled` back
 * for good, posed as in the lingering act of that `beat`.
 */
export const CHANGE = z.discriminatedUnion('what', [
  CHANGED.extend({ what: z.literal('taken') }),
  CHANGED.extend({ what: z.literal('sold'), mount: MOUNT }),
  CHANGED.extend({ what: z.literal('gone') }),
  CHANGED.extend({ what: z.literal('settled'), beat: z.number().int() }),
]);

export type Change = z.infer<typeof CHANGE>;

/** What the server holds for the player signed in on this socket. */
export const PURSE = z.object({
  balance: CUBLES,
  holdings: z.array(z.tuple([ROOM_KEY, MOUNT])),
  carried: z.array(CARRIED_ITEM),
});

export type Purse = z.infer<typeof PURSE>;

/** A command's own number, which its answer carries back. */
const ASKED = z.object({ ask: z.number().int().nonnegative() });

/**
 * What a page asks of the world. `hello` opens every socket: the session of
 * whoever is signed in, and the last change the page has. `risen` says the
 * player has watched their death through; `free` gives cubles, where the
 * server's world is a preview.
 */
export const COMMAND = z.discriminatedUnion('do', [
  ASKED.extend({
    do: z.literal('hello'),
    session: z.string().optional(),
    since: z.number().int().nonnegative(),
  }),
  ASKED.extend({ do: z.literal('buy'), room: ROOM_KEY, mount: MOUNT }),
  ASKED.extend({ do: z.literal('take'), room: ROOM_KEY }),
  ASKED.extend({ do: z.literal('light'), room: ROOM_KEY }),
  ASKED.extend({ do: z.literal('risen') }),
  ASKED.extend({ do: z.literal('free'), count: CUBLES.positive() }),
]);

export type Command = z.infer<typeof COMMAND>;

type Unnumbered<Each> = Each extends Command ? Omit<Each, 'ask'> : never;

/** A command as the page states it, before the socket numbers it. */
export type Asked = Unnumbered<Command>;

/** Why the world did not do what a page asked. */
export const DENIALS = [
  'signed-out',
  'short',
  'sold',
  'nothing-there',
  'no-match',
  'too-far',
  'dead',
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

/** What the world tells a page, a body's `PRESENCE` aside. */
export const NEWS = z.discriminatedUnion('news', [
  z.object({
    news: z.literal('answer'),
    ask: z.number(),
    denied: z.enum(DENIALS).optional(),
  }),
  z.object({ news: z.literal('changes'), changes: z.array(CHANGE) }),
  z.object({
    news: z.literal('purse'),
    purse: PURSE,
    /** A session to keep in place of the one the page said hello with. */
    session: z.string().optional(),
  }),
  z.object({ news: z.literal('death'), death: DEATH }),
]);

export type News = z.infer<typeof NEWS>;

/** `GET /ledger`: every lasting change, up to and including `seq`. */
export const LEDGER = z.object({
  seq: z.number().int().nonnegative(),
  changes: z.array(CHANGE),
});

export type Ledger = z.infer<typeof LEDGER>;
