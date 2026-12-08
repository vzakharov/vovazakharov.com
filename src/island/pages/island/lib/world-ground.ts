import { pathHash } from '@/dice/shared/roll';

import type { Vec3 } from '@/island/shared/globe';
import {
  type CoastDistance,
  detailedCoast,
  lakeWaterAt,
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

/** Water a place reads as under: a lake's where at least this share of it shows. */
const SHOWN = 0.5;

/**
 * Whether ground `height` metres up a unit direction lies under one of
 * `rivers`' water: a river's out to its shores; a lake's where the ground lies
 * under its level and the lake sheets draw the water there mostly opaque.
 */
export const wetOf =
  (rivers: RiverNetwork) =>
  (p: Vec3, height: number): boolean => {
    if (waterAt(rivers, p).river > 0) return true;
    const lake = lakeWaterAt(rivers, p);
    return lake !== null && height < lake.level && lake.shows >= SHOWN;
  };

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
  wetAt: wetOf(rivers),
  wordAt: pathHash(world),
});
