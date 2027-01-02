import { z } from 'zod';

import { sownSchema } from '../../floor';

const worldSchema = sownSchema.extend({
  holes: z.array(z.string().regex(/^[\da-f]{64}$/)).readonly(),
});

/**
 * A planted world: what its floors are laid from, and the holes in them.
 * `holes[n - 1]` commits to the hole of floor `n`; the floors number one more.
 */
export type World = z.infer<typeof worldSchema>;

/** Parses a world from untyped JSON; throws on any other shape. */
export const parseWorld = (json: unknown): World => worldSchema.parse(json);

/** How many floors `world` has: one more than it has holes. */
export const floorsOf = (world: World): number => world.holes.length + 1;
