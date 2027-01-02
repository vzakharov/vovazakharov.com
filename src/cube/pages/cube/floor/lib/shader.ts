import { COVER } from '@/gpu/shared/frame';
import { type Wgsl, wgsl } from '@/gpu/shared/shader';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { floorSource, themeOf } from '@/cube/entities/theme';

import { FLOOR_LENS } from './floor-lens.shader.generated';
import { FLOOR_STAGE } from './floor-stage.shader.generated';

const hash = pathHash('0');

const salts = rollWith(
  roll.over(roll.key({ n: roll.int }), roll.word()),
  (path) => hash(`cube/floor/salt/${path}`),
);

/**
 * Floor `n`'s own word as the WGSL constant `FLOOR_SALT`, which the stage names
 * without importing: what is painted across the whole floor is salted with it.
 */
const saltOf = (n: number): Wgsl =>
  wgsl('floor-salt', `const FLOOR_SALT = ${String(salts.at({ n }))}u;`);

/**
 * The whole shader of floor `n`, in the air of floor `air`: its own, but for
 * a floor seen through a portal, which stands in the air of the floor the
 * eye is on. Its lens is drawn over `COVER`'s `coverVertex`.
 */
export function shaderOf(n: number, air = n): string {
  const { air: around } = themeOf(air);
  return floorSource(
    { ...themeOf(n), air: around },
    saltOf(n),
    FLOOR_STAGE,
    FLOOR_LENS,
    COVER,
  );
}

/**
 * Floor 1's whole shader with `lens` for its `lensFragment`: a lens that can
 * call floor 1's `themeLens`, for an eye passing between that room and the
 * outside.
 */
export const firstFloorThrough = (lens: Wgsl): string =>
  floorSource(themeOf(1), saltOf(1), FLOOR_STAGE, lens, COVER);
