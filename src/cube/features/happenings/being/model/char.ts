import { clamp01, lerp } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  minus,
  plus,
  type Quad,
  times,
  type Vec3,
} from '@/cube/entities/world';

import type { UpperHalf } from '../../figure';
import { between, distance, panel } from '../../solid';

/** What burnt plastic is left as: soot, blistered black, and two of ash. */
const BURNT = [
  { stuff: 'fabric', tint: 0x0d_0c_0c },
  { stuff: 'fabric', tint: 0x1b_19_18 },
  { stuff: 'fabric', tint: 0x35_32_30 },
  { stuff: 'fabric', tint: 0x5e_5a_56 },
] as const;

/** A patch's side in body heights, and the most of them along a face's side. */
const PATCH = 0.055;
const MOST = 3;
/** How many patches' chances are rolled: more than any burnt body has. */
const PATCHES = 512;

const chances = rollWith(
  roll.over(
    roll.key({ patch: roll.int }),
    roll.struct({
      /** Under how much of the body's burning the patch stays plastic. */
      holds: roll.uniform(0, 1),
      shade: roll.uniform(0, 1),
      /** How far its corner strays, as shares of its sides. */
      across: roll.uniform(-0.32, 0.32),
      along: roll.uniform(-0.32, 0.32),
    }),
  ),
  (path) => pathHash('0')(`cube/happenings/char/${path}`),
);
const ROLLED = Array.from({ length: PATCHES }, (_, patch) => {
  const { holds, shade, across, along } = chances.at({ patch });
  return { holds, shade, across, along };
});

/** How many patches go along a side `long` body heights. */
const cutsOf = (long: number): number =>
  Math.min(MOST, Math.max(1, Math.round(long / PATCH)));

/** How far along `of` patches the corner `step` is, off its lattice `by` only inside the face. */
const strayed = (step: number, of: number, by = 0): number =>
  (step + (step > 0 && step < of ? by : 0)) / of;

/**
 * The upper half of `body` in uneven patches, each burnt matt once `share` of
 * the burning, 0 to 1, has come to it: the higher up the body the sooner, so
 * the waist is where plastic and soot are mixed. Its legs stay as they are.
 */
export function charred(
  { trunk, arms, skull, joints }: UpperHalf,
  share: number,
) {
  const { hips, stature: tall } = joints;
  let next = 0;
  const patched = (quad: Quad): Quad[] => {
    const [a, b, c, d] = quad.corners;
    const [wide, long] = [
      cutsOf(distance(a, b) / tall),
      cutsOf(distance(b, c) / tall),
    ];
    const first = next;
    next += (wide + 1) * (long + 1);
    const rolledAt = (i: number, j: number) =>
      ROLLED[(first + j * (wide + 1) + i) % PATCHES];
    /** The corner `i` along and `j` up. */
    const at = (i: number, j: number): Vec3 => {
      const strays = rolledAt(i, j);
      const x = strayed(i, wide, strays?.across);
      const y = strayed(j, long, strays?.along);
      return between(between(a, b, x), between(d, c, x), y);
    };
    return Array.from({ length: wide * long }, (_, cell) => {
      const [i, j] = [cell % wide, Math.floor(cell / wide)];
      const corners = [
        at(i, j),
        at(i + 1, j),
        at(i + 1, j + 1),
        at(i, j + 1),
      ] as const;
      const middle = times(plus(corners[0], corners[2]), 0.5);
      const height = clamp01(minus(middle, hips)[1] / (0.3 * tall));
      const { holds = 0, shade = 0 } = rolledAt(i, j) ?? {};
      const burns = holds < share * lerp(0.35, 1.25, height);
      const made = burns
        ? BURNT[Math.floor(shade ** 1.4 * BURNT.length)]
        : null;
      return made ? panel(quad.room, corners, made) : { ...quad, corners };
    });
  };
  return {
    trunk: trunk.flatMap((quad) => patched(quad)),
    arms: arms.flatMap((quad) => patched(quad)),
    skull: skull.flatMap((quad) => patched(quad)),
  };
}
