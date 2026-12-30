import { z } from 'zod';

import type { Ticked } from '@/kernel/shared/typings';

import { ROOM_KEY } from './presence';

/**
 * The key of every machine at the arcade, which stands in no room: a game there
 * is known by its sentence alone, whichever machine holds it.
 */
export const ARCADE_KEY = 'arcade';

/** The key of the machine that is `ordinal` among those of the room of key `room`. */
export const machineIn = (room: string, ordinal: number): string =>
  `${room}/${String(ordinal)}`;

/** The key of the room machine `machine` stands in; null for one at the arcade. */
export const roomOfMachine = (machine: string): string | null =>
  machine === ARCADE_KEY ? null : machine.slice(0, machine.lastIndexOf('/'));

/** A machine to play at: at the arcade, or in a room, by its key and which of that room's it is. */
export const MACHINE = z.union([
  z.literal(ARCADE_KEY),
  z
    .string()
    .regex(/\/\d{1,2}$/)
    .refine((key) => ROOM_KEY.safeParse(roomOfMachine(key)).success),
]);

const AT_MACHINE = z.object({ machine: MACHINE });

export type AtMachine = z.infer<typeof AT_MACHINE>;

/** The seed of a play's luck. */
export const SEED = z.number().int().nonnegative();

/** The sentence of a game, as the arcade spells it. */
export const SENTENCE = z.string().min(1).max(2000);

/** What a play is thrown from. */
const COIN = z.object({ seed: SEED, text: SENTENCE });

export type Coin = z.infer<typeof COIN>;

/** How many ticks a play is told of for: an hour's. */
export const LONGEST_PLAY = 60 * 60 * 30;

/** The most presses kept of one play: an hour's, at nine a second. */
export const MOST_KEPT = 1 << 15;

/** How long a play has run, and how many presses it has taken. */
type Played = Ticked & { pressCount: number };

/**
 * Whether the world keeps a play whole, to tell it over again and to judge its
 * score by. One it does not goes on for its player alone.
 */
export const isKeepable = ({ ticks, pressCount }: Played): boolean =>
  ticks < LONGEST_PLAY && pressCount <= MOST_KEPT;

/** How many presses one message carries: about half of `SOCKET_LIMITS.characters`. */
export const MOST_AT_ONCE = 4096;

/**
 * The presses of a play since the last told of, as the arcade packs them, and
 * how many ticks it has run `until` now by them all.
 */
const PRESSED = z.object({
  presses: z
    .array(
      z
        .number()
        .int()
        .nonnegative()
        .lt(64 * LONGEST_PLAY),
    )
    .max(MOST_AT_ONCE),
  until: z.number().int().nonnegative().max(LONGEST_PLAY),
});

export type Pressed = z.infer<typeof PRESSED>;

/**
 * What a page says of its player at an arcade machine: they `take` one in the
 * room they stand in, or at the arcade while they stand in none, put a `coin`
 * in it, `press` its panel, and `leave` it, as they do by walking off.
 */
export const SEATING = z.discriminatedUnion('seat', [
  AT_MACHINE.extend({ seat: z.literal('take') }),
  COIN.extend({ seat: z.literal('coin') }),
  PRESSED.extend({ seat: z.literal('press') }),
  z.object({ seat: z.literal('leave') }),
]);

export type Seating = z.infer<typeof SEATING>;

/**
 * What a page is told of the machines in the rooms it watches: one is `taken`,
 * nobody's play yet on it; or a play begins there with a `coin`, and goes on by
 * each `press`; or it is `free`, or out of sight. `refused` answers a page that
 * may not take one, and that page alone.
 */
export const SEATED = z.discriminatedUnion('seat', [
  AT_MACHINE.extend({ seat: z.literal('taken') }),
  AT_MACHINE.extend({ ...COIN.shape, seat: z.literal('coin') }),
  AT_MACHINE.extend({ ...PRESSED.shape, seat: z.literal('press') }),
  AT_MACHINE.extend({ seat: z.literal('free') }),
  AT_MACHINE.extend({ seat: z.literal('refused') }),
]);

export type Seated = z.infer<typeof SEATED>;
