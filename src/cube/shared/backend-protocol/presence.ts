import { z } from 'zod';

import { roomsAcross } from '../lib/room-shape';
import { NUMBERED } from './wire';

export const PRESENCE_SOCKET = {
  path: '/presence',
  ping: 'ping',
  pong: 'pong',
} as const;

/** What the server takes from one socket, closing one that goes past any of it. */
export const SOCKET_LIMITS = {
  /** Messages in a second. */
  messages: 30,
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
export const ROOM_KEY = z.string().refine((key) => {
  const match = /^([1-9]\d?)\/(0|[1-9]\d{0,19})\/(0|[1-9]\d{0,19})$/.exec(key);
  if (match === null) return false;
  const [, floor, x, y] = match;
  const n = Number(floor);
  const across = roomsAcross(n);
  return n <= 66 && BigInt(x ?? '') < across && BigInt(y ?? '') < across;
});

const AXIS = z.number().gte(0).lt(1);
export const LOCATION = z.object({
  room: ROOM_KEY,
  u: AXIS,
  v: AXIS,
  eyeAbove: z.number().min(-0.25).max(0.5),
  scale: z.number().min(0.5).max(1),
  yaw: z.number(),
});

export type Location = z.infer<typeof LOCATION>;

/** The most rooms a page sees into at once, watched or filmed, and the most it listens to. */
export const MOST_ROOMS = { seen: 1024, heard: 256 } as const;

/**
 * One socket owns one body. Omit both lists to keep the same subscriptions on a
 * floor. One with a number is answered once everybody in the rooms it watches
 * has been told of.
 */
export const MOVEMENT = NUMBERED.partial().extend({
  pose: LOCATION,
  step: z.number().min(0).max(1).optional(),
  watch: z.array(ROOM_KEY).max(MOST_ROOMS.seen).optional(),
  /** Rooms on adjacent floors sending only footsteps. Replaced with `watch`. */
  listen: z.array(ROOM_KEY).max(MOST_ROOMS.heard).optional(),
  /**
   * The body is out of the cube, on the island, and `pose` is the doorway it
   * would come back in by.
   */
  ashore: z.boolean().optional(),
  /**
   * The room the walk began in, where it began at an address rather than where
   * another left off: said on the first movement of that walk alone.
   */
  arrived: ROOM_KEY.optional(),
});

export type Movement = z.infer<typeof MOVEMENT>;

/**
 * The rooms the page's pictures show, in place of those they showed: it is told
 * of every being there, and of no player.
 */
export const FILMING = z.object({
  film: z.array(ROOM_KEY).max(MOST_ROOMS.seen),
});

export type Filming = z.infer<typeof FILMING>;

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
export const WAY_THROUGH = z.object({
  room: ROOM_KEY,
  isEast: z.boolean(),
  toward: z.union([z.literal(1), z.literal(-1)]),
});

/** A door a being goes through, its leaf beginning to swing at `opens`, in milliseconds since the epoch. */
const PUSHED = WAY_THROUGH.extend({ opens: z.number() });

export type Pushed = z.infer<typeof PUSHED>;

/**
 * A being's state, and when it began, in milliseconds since the epoch. `prey`
 * is the presence id of the player it hunts, while that is on its floor;
 * `doors` are those about to open before it and not yet shut behind it.
 * `back` is on one that stands where it was lit: since when, in milliseconds
 * since the epoch, and the beat of the mannequin it is about to be.
 */
export const BEING = z.object({
  state: z.enum(BEING_STATES),
  since: z.number(),
  prey: z.string().optional(),
  doors: z.array(PUSHED).optional(),
  back: z.object({ since: z.number(), beat: z.number().int() }).optional(),
});

export type Being = z.infer<typeof BEING>;

/** A signed-in player's body, whose badge says their `shownId`; no other has one. */
const BADGED = z.object({ badge: z.string().optional() });

export type Badged = z.infer<typeof BADGED>;

/**
 * A null pose removes the body. A body that is no player's carries the `being`
 * it is.
 */
const BODY = BADGED.extend({
  id: z.string(),
  pose: LOCATION.nullable(),
  being: BEING.optional(),
});

export type Body = z.infer<typeof BODY>;

/** Footfalls travel with live moves only. */
export const PRESENCE = BODY.extend({
  step: z.object({ strength: z.number(), count: z.number() }).optional(),
});

export type Presence = z.infer<typeof PRESENCE>;
