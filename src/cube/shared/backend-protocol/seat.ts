import { z } from 'zod';

import { roomKeySchema } from './presence';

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
export const machineSchema = z.union([
  z.literal(ARCADE_KEY),
  z
    .string()
    .regex(/\/\d{1,2}$/)
    .refine((key) => roomKeySchema.safeParse(roomOfMachine(key)).success),
]);

const atMachineSchema = z.object({ machine: machineSchema });

export type AtMachine = z.infer<typeof atMachineSchema>;

/** The seed of a play's luck. */
export const seedSchema = z.number().int().nonnegative();

/** The sentence of a game, as the arcade spells it. */
export const sentenceSchema = z.string().min(1).max(2000);

/** What a play is thrown from. */
const coinSchema = z.object({ seed: seedSchema, text: sentenceSchema });

export type Coin = z.infer<typeof coinSchema>;

/** How many presses one message carries: about half of `SOCKET_LIMITS.characters`, as people press. */
export const MOST_AT_ONCE = 4096;

/** What a press is less than, as the arcade packs it: some six hundred hours after the last. It keeps a message within `SOCKET_LIMITS.characters`. */
export const PRESS_BELOW = 2 ** 31;

/**
 * The presses of a play since the last told of, as the arcade packs them, and
 * how many ticks it has run `until` now by them all.
 */
const pressedSchema = z.object({
  presses: z
    .array(z.number().int().nonnegative().lt(PRESS_BELOW))
    .max(MOST_AT_ONCE),
  until: z.number().int().nonnegative(),
});

export type Pressed = z.infer<typeof pressedSchema>;

/**
 * What a page says of its player at an arcade machine: they `take` one in the
 * room they stand in, or at the arcade while they stand in none, put a `coin`
 * in it, `press` its panel, and `leave` it, as they do by walking off.
 */
export const seatingSchema = z.discriminatedUnion('seat', [
  atMachineSchema.extend({ seat: z.literal('take') }),
  coinSchema.extend({ seat: z.literal('coin') }),
  pressedSchema.extend({ seat: z.literal('press') }),
  z.object({ seat: z.literal('leave') }),
]);

export type Seating = z.infer<typeof seatingSchema>;

/**
 * What a page is told of the machines in the rooms it watches: one is `taken`,
 * with no play on it to be shown; or a play begins there with a `coin`, and
 * goes on by each `press`; or it is `free`, or out of sight. `refused` answers
 * a page that may not take one, and that page alone.
 */
export const seatedSchema = z.discriminatedUnion('seat', [
  atMachineSchema.extend({ seat: z.literal('taken') }),
  atMachineSchema.extend({ ...coinSchema.shape, seat: z.literal('coin') }),
  atMachineSchema.extend({ ...pressedSchema.shape, seat: z.literal('press') }),
  atMachineSchema.extend({ seat: z.literal('free') }),
  atMachineSchema.extend({ seat: z.literal('refused') }),
]);

export type Seated = z.infer<typeof seatedSchema>;
