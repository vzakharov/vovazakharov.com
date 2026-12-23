import { z } from 'zod';

import { BEING, LOCATION, WAY_THROUGH } from '@/cube/shared/backend-protocol';

import { COURSE } from './course';
import { STANDS_BY } from './pace';

const { room: ROOM } = LOCATION.shape;

/**
 * What a course ends in: a `look` around for the next, a `door` leading to
 * another floor, a place on the floor over or under a hole, the water, the
 * end of the water, or the end of it all.
 */
const NEXT = z.discriminatedUnion('do', [
  z.object({ do: z.literal('look') }),
  z.object({ do: z.literal('through'), door: WAY_THROUGH }),
  z.object({ do: z.literal('come-out'), at: LOCATION }),
  z.object({ do: z.literal('douse') }),
  z.object({ do: z.literal('hunt') }),
  z.object({ do: z.literal('home') }),
]);

/** What a being is at: a course, and what it ends in. */
const PLAN = z.object({ course: COURSE, next: NEXT });

export type Plan = z.infer<typeof PLAN>;

/** The hole its quarry went down last: the room it is in, and the room under it. */
const FALLEN = z.object({ room: ROOM, into: ROOM });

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
  /** When its quarry was last heard to have taken a step, in milliseconds since the epoch. */
  stirred: z.number().default(0),
  /** Where its quarry was when it last chose its way. */
  aimed: LOCATION.nullable(),
  fallen: FALLEN.nullable(),
  /** No lunge before this moment, in milliseconds since the epoch. */
  rests: z.number(),
});

export type Life = z.infer<typeof LIFE>;

/** Whether the quarry of `life` stands still at `now`, as far as it has heard. */
export const isStill = ({ stirred }: Life, now: number): boolean =>
  now - stirred >= 1000 * STANDS_BY.still;
