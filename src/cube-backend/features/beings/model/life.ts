import { z } from 'zod';

import { BEING, LOCATION } from '@/cube/shared/backend-protocol';

import { COURSE } from './course';

const { room: ROOM } = LOCATION.shape;

/** A door as gone through: its wall by the room west or north of it, and the way. */
const DOOR = z.object({
  room: ROOM,
  isEast: z.boolean(),
  toward: z.union([z.literal(1), z.literal(-1)]),
});

/**
 * What a course ends in: a `look` around for the next, a `door` leading to
 * another floor, a place on the floor over or under a hole, the water, the
 * end of the water, or the end of it all.
 */
const THEN = z.discriminatedUnion('do', [
  z.object({ do: z.literal('look') }),
  z.object({ do: z.literal('through'), door: DOOR }),
  z.object({ do: z.literal('come-out'), at: LOCATION }),
  z.object({ do: z.literal('douse') }),
  z.object({ do: z.literal('hunt') }),
  z.object({ do: z.literal('home') }),
]);

export type Then = z.infer<typeof THEN>;

/** What a being is at: a course, and what it ends in. */
const PLAN = z.object({ course: COURSE, then: THEN });

export type Plan = z.infer<typeof PLAN>;

/** The hole its quarry went down last: the room it is in, and the room under it. */
const FALLEN = z.object({ room: ROOM, into: ROOM });

export type Fallen = z.infer<typeof FALLEN>;

/** Everything a being is between two looks at it: one row of the object's storage. */
export const LIFE = z.object({
  id: z.string(),
  /** The account of whoever lit it. */
  by: z.string(),
  /** Where it stood as a mannequin, and in which beat. */
  home: z.object({ room: ROOM, beat: z.number().int() }),
  being: BEING,
  plan: PLAN,
  /** The way it roams, in radians east to south. */
  heading: z.number(),
  /** How many courses it has set out on, which its rolls are named by. */
  legs: z.number().int().nonnegative(),
  /** Where its quarry is, null while that is out on the island. */
  quarry: LOCATION.nullable(),
  /** Where its quarry was when it last chose its way. */
  aimed: LOCATION.nullable(),
  fallen: FALLEN.nullable(),
  /** No lunge before this moment, in milliseconds since the epoch. */
  rests: z.number(),
});

export type Life = z.infer<typeof LIFE>;
