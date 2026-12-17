import { z } from 'zod';

import { roomsAcross } from '../lib/room-shape';

export const PRESENCE_SOCKET = {
  path: '/presence',
  ping: 'ping',
  pong: 'pong',
} as const;

/** Players share rooms and map markers from this floor down. */
export const FIRST_SHARED_FLOOR = 7;
/** One floor earlier, players can hear each other through the slab. */
export const FIRST_AUDIBLE_FLOOR = FIRST_SHARED_FLOOR - 1;

/** Decimal roomKey, including the 65-bit coordinates of floor 66. */
const ROOM = z.string().refine((key) => {
  const match = /^([1-9]\d?)\/(0|[1-9]\d{0,19})\/(0|[1-9]\d{0,19})$/.exec(key);
  if (match === null) return false;
  const [, floor, x, y] = match;
  const n = Number(floor);
  const across = roomsAcross(n);
  return n <= 66 && BigInt(x ?? '') < across && BigInt(y ?? '') < across;
});

const AXIS = z.number().gte(0).lt(1);
const LOCATION = z.object({
  room: ROOM,
  u: AXIS,
  v: AXIS,
  eyeAbove: z.number().min(-0.25).max(0.5),
  scale: z.number().min(0.5).max(1),
  yaw: z.number(),
});

export type Location = z.infer<typeof LOCATION>;

/** One socket owns one body. Omit both lists to keep the same subscriptions on a floor. */
export const MOVEMENT = z.object({
  pose: LOCATION,
  step: z.number().min(0).max(1).optional(),
  watch: z.array(ROOM).max(1024).optional(),
  /** Rooms on adjacent floors sending only footsteps. Replaced with `watch`. */
  listen: z.array(ROOM).max(256).optional(),
});

export type Movement = z.infer<typeof MOVEMENT>;

/** Footfalls travel with live moves only. A null pose removes the body. */
export const PRESENCE = z.object({
  id: z.string(),
  pose: LOCATION.nullable(),
  step: z.object({ strength: z.number(), count: z.number() }).optional(),
});

export type Presence = z.infer<typeof PRESENCE>;
