import { pathHash } from '@/dice/shared/roll';

import {
  type CoastDistance,
  detailedCoast,
  landHeight,
  type RiverNetwork,
  sampleSphereField,
  sandAtSphere,
  type SphereField,
  waterAt,
} from '@/island/entities/terrain';
import type { GroundAt } from '@/island/features/eye';

import type { TreeGround } from '../model/tree-placing';

/** Ground before a world's field arrives; nothing reads it before then. */
export const SEA_LEVEL: GroundAt = () => 0;

/**
 * The signed distance to the coast a world's field holds, bent by its terrain
 * seed: the one coast the tiles, their selection and the eye all read.
 */
export const coastOf = (field: SphereField, seed: number): CoastDistance =>
  detailedCoast((p) => sampleSphereField(field, p), seed);

/** The ground the eye stands on: the world's relief with no detail cut, its rivers' valleys in it. */
export const groundOf =
  (coast: CoastDistance, seed: number, rivers: RiverNetwork): GroundAt =>
  (p) =>
    landHeight(rivers, coast, seed, p);

/** The ground the trees of world number `world` stand on. */
export const treeGround = (
  coast: CoastDistance,
  seed: number,
  rivers: RiverNetwork,
  world: string,
): TreeGround => ({
  seed,
  groundAt: groundOf(coast, seed, rivers),
  sandAt: (p, height) => sandAtSphere(coast, p, height),
  wetAt: (p) => waterAt(rivers, p).river > 0,
  wordAt: pathHash(world),
});
