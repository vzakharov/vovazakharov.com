import { clamp01, lerp } from '@/scene/shared/lib/ease';

import { memo } from '@/dice/shared/lib/memo';
import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  blended,
  dot,
  minus,
  plus,
  type Quad,
  times,
  type Vec3,
} from '@/cube/entities/world';

import type { UpperHalf } from '../../figure';
import { distance, panel } from '../../solid';

/** What burnt plastic is left as: soot, blistered black, and two of ash. */
const BURNT = [
  { stuff: 'fabric', tint: 0x0d_0c_0c },
  { stuff: 'fabric', tint: 0x1b_19_18 },
  { stuff: 'fabric', tint: 0x35_32_30 },
  { stuff: 'fabric', tint: 0x5e_5a_56 },
] as const;

/** A patch's side in body heights. */
const PATCH = 0.055;
/** How many patches' chances are rolled: more than any burnt body has. */
const PATCHES = 640;
/** How far off the spine its shoulders are, in body heights. */
const OUTERMOST = 0.19;
/** How much more of the side the fire was on burns than of the other, at the most. */
const LEAN = 0.7;

/** How each body burns, by its seed: no two are left alike. */
const burns = rollWith(
  roll.over(
    roll.key({ body: roll.int }),
    roll.struct({
      /** How much of it burns at the hips, where the fire is least. */
      low: roll.uniform(0, 0.75),
      /** Which side the fire was on, from -1 its left to 1 its right. */
      leans: roll.uniform(-1, 1),
      /** How much rather soot is left of it than ash. */
      sooty: roll.uniform(0.7, 2.6),
      /** The most patches along a face's side, past two. */
      more: roll.pick(3),
      patches: roll.over(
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
    }),
  ),
  (path) => pathHash('0')(`cube/happenings/char/${path}`),
);

const rolledFor = (body: number) => {
  const { more, patches, ...burn } = burns.at({ body });
  return {
    ...burn,
    most: 2 + more,
    patches: Array.from({ length: PATCHES }, (_, patch) =>
      patches.at({ patch }),
    ),
  };
};
/** As many bodies as are ever burnt in one sight, several times over. */
const kept = memo<ReturnType<typeof rolledFor>>(64);

/** How many patches go along a side `long` body heights, `most` at the most. */
const cutsOf = (long: number, most: number): number =>
  Math.min(most, Math.max(1, Math.round(long / PATCH)));

/** How far along `of` patches the corner `step` is, off its lattice `by` only inside the face. */
const strayed = (step: number, of: number, by = 0): number =>
  (step + (step > 0 && step < of ? by : 0)) / of;

/**
 * The upper half of `body` in uneven patches, each burnt matt once `share` of
 * the burning, 0 to 1, has come to it: the higher up the body the sooner, so
 * the waist is where plastic and soot are mixed. Its legs stay as they are.
 * Which patches, how far down and on which side is the body's own, by `seed`.
 */
export function charred(
  { trunk, arms, skull, joints }: UpperHalf,
  share: number,
  seed: number,
) {
  const { hips, side, stature: tall } = joints;
  const { low, leans, sooty, most, patches } = kept(String(seed), () =>
    rolledFor(seed),
  );
  let next = 0;
  const patched = (quad: Quad): Quad[] => {
    const [a, b, c, d] = quad.corners;
    const [wide, long] = [
      cutsOf(distance(a, b) / tall, most),
      cutsOf(distance(b, c) / tall, most),
    ];
    const first = next;
    next += (wide + 1) * (long + 1);
    const rolledAt = (i: number, j: number) =>
      patches[(first + j * (wide + 1) + i) % PATCHES];
    /** The corner `i` along and `j` up. */
    const at = (i: number, j: number): Vec3 => {
      const strays = rolledAt(i, j);
      const x = strayed(i, wide, strays?.across);
      const y = strayed(j, long, strays?.along);
      return blended(blended(a, b, x), blended(d, c, x), y);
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
      const off = minus(middle, hips);
      const height = clamp01(off[1] / (0.3 * tall));
      const aside = dot(off, side) / (OUTERMOST * tall);
      const { holds = 0, shade = 0 } = rolledAt(i, j) ?? {};
      const reached = lerp(low, 1.25, height) + LEAN * leans * aside;
      const made =
        holds < share * reached
          ? BURNT[Math.floor(shade ** sooty * BURNT.length)]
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
