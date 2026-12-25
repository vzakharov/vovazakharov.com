import type { Vec2 } from '@/scene/shared/lib/vec2';

import type { Sound } from '@/cube/shared/lib/acoustics';
import { CUBE_BOX, islandHeight, waterLevelAt } from '@/cube/entities/island';
import { isOutside, type Whereabouts } from '@/cube/entities/world';

import { INDOORS, type OutsideMix, outsideMix, type Scene } from './mix';
import { coastOf } from './shore';

const CUBE_MIDDLE: Vec2 = [
  (CUBE_BOX.min[0] + CUBE_BOX.max[0]) / 2,
  (CUBE_BOX.min[2] + CUBE_BOX.max[2]) / 2,
];

/** How many stretches the island's shore is heard as. */
const STRETCHES = 32;

/** The island the cube hangs over, as the ear has it. */
export const SOUNDING_ISLAND: Scene = {
  coast: coastOf(
    { islandHeight, waterAt: waterLevelAt },
    CUBE_MIDDLE,
    STRETCHES,
  ),
  cube: CUBE_MIDDLE,
};

/**
 * How the open beach sounds with nobody on it: no lamps, no walls to ring off,
 * and its air is the wind's own layer.
 */
export const BEACH: Sound = { footing: 'sand', hum: 0, air: 0, echo: 0.12 };

/**
 * What an eye at `at` hears of `scene`'s outside, `seconds` into the hour: all
 * of it in the open and nothing indoors. The entrance hall is a step from the
 * open, so there the layers stay ready at no level; anywhere below, null —
 * nothing to keep sounding.
 */
export function heardFrom(
  scene: Scene,
  at: Whereabouts,
  seconds: number,
): OutsideMix | null {
  if (isOutside(at)) {
    const { eye, yaw } = at;
    return outsideMix(scene, { at: [eye[0], eye[2]], gaze: yaw }, seconds);
  }
  return at.n === 1 ? INDOORS : null;
}
