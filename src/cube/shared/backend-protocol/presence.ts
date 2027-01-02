import { z } from 'zod';

import { roomsAcross } from '../lib/room-shape';
import { numberedSchema } from './wire';

export const PRESENCE_SOCKET = {
  path: '/presence',
  ping: 'ping',
  pong: 'pong',
} as const;

/** What the server takes from one socket, closing one that goes past any of it. */
export const SOCKET_LIMITS = {
  /**
   * The `most` messages `within` so many milliseconds, long enough for what a
   * stalled network held back to come all at once.
   */
  messages: { most: 300, within: 10_000 },
  /** Characters in a message. */
  characters: 64 * 1024,
  /** Milliseconds with no message, a ping being one. */
  silence: 30_000,
} as const;

/** Players share rooms and map markers from this floor down. */
export const FIRST_SHARED_FLOOR = 7;
/** One floor earlier, players can hear each other through the slab. */
export const FIRST_AUDIBLE_FLOOR = FIRST_SHARED_FLOOR - 1;

/**
 * How far a being's scream carries, in room sides, walls or not: everyone on
 * its floor within that is told of the being.
 */
export const SCREAM_CARRIES = 14;

/** Decimal roomKey, including the 65-bit coordinates of floor 66. */
export const roomKeySchema = z.string().refine((key) => {
  const match = /^([1-9]\d?)\/(0|[1-9]\d{0,19})\/(0|[1-9]\d{0,19})$/.exec(key);
  if (match === null) return false;
  const [, floor, x, y] = match;
  const n = Number(floor);
  const across = roomsAcross(n);
  return n <= 66 && BigInt(x ?? '') < across && BigInt(y ?? '') < across;
});

/** The floor of the room whose `roomKeySchema` key is `key`. */
export const floorOfRoom = (key: string): number => Number.parseInt(key, 10);

/**
 * Which carriage of the metro's trains: its line by number, which of that
 * line's two trains, and its place in that, counted the way the line is told.
 */
const coachNameSchema = z.object({
  line: z.number().int(),
  train: z.union([z.literal(0), z.literal(1)]),
  carriage: z.number().int().min(0).max(15),
});

export type CoachName = z.infer<typeof coachNameSchema>;

/**
 * Where a body is in a carriage that takes it along: how far ahead of its
 * middle and to the right of it, in room sides, and radians it is turned from
 * the way the line goes there.
 */
const aboardSchema = coachNameSchema.extend({
  ahead: z.number().min(-2).max(2),
  right: z.number().min(-1).max(1),
  turned: z.number(),
});

export type Aboard = z.infer<typeof aboardSchema>;

const axisSchema = z.number().gte(0).lt(1);
export const locationSchema = z.object({
  room: roomKeySchema,
  u: axisSchema,
  v: axisSchema,
  eyeAbove: z.number().min(-0.25).max(0.5),
  scale: z.number().min(0.5).max(1),
  yaw: z.number(),
  /** Of one who rides a train: the rest is where that was as this was said. */
  aboard: aboardSchema.optional(),
});

export type Location = z.infer<typeof locationSchema>;

/** The most rooms a page sees into at once, watched or filmed, and the most it listens to. */
export const MOST_ROOMS = { seen: 1024, heard: 256 } as const;

/**
 * One socket owns one body. Omit both lists to keep the same subscriptions on a
 * floor. One with a number is answered once everybody in the rooms it watches
 * has been told of.
 */
export const movementSchema = numberedSchema.partial().extend({
  pose: locationSchema,
  step: z.number().min(0).max(1).optional(),
  watch: z.array(roomKeySchema).max(MOST_ROOMS.seen).optional(),
  /** Rooms on adjacent floors sending only footsteps. Replaced with `watch`. */
  listen: z.array(roomKeySchema).max(MOST_ROOMS.heard).optional(),
  /**
   * The body is out of the cube, on the island, and `pose` is the doorway it
   * would come back in by.
   */
  ashore: z.boolean().optional(),
  /**
   * The room the walk began in, where it began at an address rather than where
   * another left off: said on the first movement of that walk alone.
   */
  arrived: roomKeySchema.optional(),
});

export type Movement = z.infer<typeof movementSchema>;

/**
 * The rooms the page's pictures show, in place of those they showed: it is told
 * of every being there, and of no player.
 */
export const filmingSchema = z.object({
  film: z.array(roomKeySchema).max(MOST_ROOMS.seen),
});

export type Filming = z.infer<typeof filmingSchema>;

/**
 * What a mannequin set alight is up to: `lit` and running, `doused` under a
 * shower, `hunting` whoever lit it, `lunging` at them, its face bared, or
 * `homing`, over with them and on its way back to its stand.
 */
export const BEING_STATES = [
  'lit',
  'doused',
  'hunting',
  'lunging',
  'homing',
] as const;

/** The seconds a homing being's soot takes to go. */
export const CLEANS_FOR = 40;

/** The seconds one back on its stand takes to be posed on it as its mannequin is. */
export const POSES_FOR = 2.5;

/** A way through a door: its wall by the room west or north of it, and into which of its two rooms. */
export const wayThroughSchema = z.object({
  room: roomKeySchema,
  isEast: z.boolean(),
  toward: z.union([z.literal(1), z.literal(-1)]),
});

/** A door a being goes through, its leaf beginning to swing at `opens`, in milliseconds since the epoch. */
const pushedSchema = wayThroughSchema.extend({ opens: z.number() });

export type Pushed = z.infer<typeof pushedSchema>;

/**
 * A being's state, and when it began, in milliseconds since the epoch. `prey`
 * is the presence id of the player it hunts, while that is on its floor;
 * `doors` are those about to open before it and not yet shut behind it.
 * `back` is on one that stands where it was lit: since when, in milliseconds
 * since the epoch, and the beat of the mannequin it is about to be.
 */
export const beingSchema = z.object({
  state: z.enum(BEING_STATES),
  since: z.number(),
  prey: z.string().optional(),
  doors: z.array(pushedSchema).optional(),
  back: z.object({ since: z.number(), beat: z.number().int() }).optional(),
});

export type Being = z.infer<typeof beingSchema>;

/** A signed-in player's body, whose badge says their `shownId`; no other has one. */
const badgedSchema = z.object({ badge: z.string().optional() });

export type Badged = z.infer<typeof badgedSchema>;

/**
 * A null pose removes the body. A body that is no player's carries the `being`
 * it is.
 */
const bodySchema = badgedSchema.extend({
  id: z.string(),
  pose: locationSchema.nullable(),
  being: beingSchema.optional(),
});

export type Body = z.infer<typeof bodySchema>;

/** Footfalls travel with live moves only. */
export const presenceSchema = bodySchema.extend({
  step: z.object({ strength: z.number(), count: z.number() }).optional(),
});

export type Presence = z.infer<typeof presenceSchema>;
