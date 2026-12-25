import { z } from 'zod';

import {
  beingSchema,
  locationSchema,
  wayThroughSchema,
} from '@/cube/shared/backend-protocol';

import { courseSchema } from './course';
import { STANDS_BY } from './pace';
import type { WithSenses } from './senses';

const { room: ROOM } = locationSchema.shape;

/**
 * What a course ends in: a `look` around for the next, a `door` leading to
 * another floor, the water, the end of the water, the setting out for `home`,
 * the `stand` it was lit on, or the end of it all, to `settle` there.
 */
const nextSchema = z.discriminatedUnion('do', [
  z.object({ do: z.literal('look') }),
  z.object({ do: z.literal('through'), door: wayThroughSchema }),
  z.object({ do: z.literal('douse') }),
  z.object({ do: z.literal('hunt') }),
  z.object({ do: z.literal('home') }),
  z.object({ do: z.literal('stand') }),
  z.object({ do: z.literal('settle') }),
]);

/** What a being is at: a course, and what it ends in. */
const planSchema = z.object({ course: courseSchema, next: nextSchema });

export type Plan = z.infer<typeof planSchema>;

/** What keeps a revenant off its quarry. */
const wardSchema = z.object({
  /** Whether its quarry is in a room of their own, where nothing has them. */
  refuge: z.boolean().default(false),
  /** When the match its quarry struck last burns out, in milliseconds since the epoch. */
  burns: z.number().default(0),
  /** Whether another after the same player is nearer to them, so that this one keeps out of their sight. */
  hides: z.boolean().default(false),
});

export type Ward = z.infer<typeof wardSchema>;

/** Everything a being is between two looks at it: one row of the object's storage. */
export const lifeSchema = wardSchema.extend({
  id: z.string(),
  /** The account of whoever lit it; null once they are gone for good, when it hunts nobody and is on its way home, by the water if it burns. */
  by: z.string().nullable(),
  /** Where it stood as a mannequin, and in which beat; a row may know its room alone. */
  home: z.object({
    room: ROOM,
    beat: z.number().int(),
    stood: locationSchema.optional(),
  }),
  being: beingSchema,
  plan: planSchema,
  /** The way it roams, in radians east to south. */
  heading: z.number(),
  /** How many courses it has set out on, which its rolls are named by. */
  legs: z.number().int().nonnegative(),
  /**
   * Where its quarry is; its stand once it is homing. Null while they are where
   * it cannot come after them, on the island or a floor without portals, or
   * dead of another's hand and not yet heard of since: it wanders till then.
   */
  quarry: locationSchema.nullable(),
  /** When its quarry was last heard to have taken a step, in milliseconds since the epoch. */
  stirred: z.number().default(0),
  /** Where its quarry was when it last chose its way. */
  aimed: locationSchema.nullable(),
  /** No lunge before this moment, in milliseconds since the epoch. */
  rests: z.number(),
  /** The portal it came out of last, whichever way; null before it has been through one. */
  behind: wayThroughSchema.omit({ toward: true }).nullable().default(null),
});

export type Life = z.infer<typeof lifeSchema>;

/** Whether a revenant that hides may go through a room that another after the same player has yet to. */
export type Crossing = { mayCross: boolean };

/** Which rooms a being's quarry has bought, by key: a revenant of theirs keeps out of them, whether they are in or not. */
export type Owning = { isOwn: (room: string) => boolean };

/** A thing done by one among `others`, every being of the world but itself. */
export type Amid = WithSenses & Crossing & Owning & { others: readonly Life[] };

/** Whether `life` is over but for its going home: a row may say so by its plan alone. */
export const isHomeward = ({ being, plan }: Life): boolean =>
  being.state === 'homing' || plan.next.do === 'home';

/** Whether `life` is after its quarry now. */
export const isHunting = (life: Life): boolean =>
  life.quarry !== null &&
  (life.being.state === 'hunting' || life.being.state === 'lunging') &&
  !isHomeward(life);

/** Whether the quarry of `life` stands still at `now`, as far as it has heard. */
export const isStill = ({ stirred }: Life, now: number): boolean =>
  now - stirred >= 1000 * STANDS_BY.still;

/** Whether a match of its quarry's burns at `now`, as far as `life` knows. */
export const isWary = ({ burns }: Life, now: number): boolean => now < burns;
