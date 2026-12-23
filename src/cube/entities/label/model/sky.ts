import { type Dice, whole } from './dice';
import type { Emblem } from './emblem';
import {
  band,
  counted,
  disc,
  HALF_TURN,
  polar,
  set,
  type Shape,
} from './shapes';

export function sun(dice: Dice): Emblem {
  const beams = 2 * whole(dice('beams'), 4, 9);
  const step = (2 * HALF_TURN) / beams;
  return {
    figure: disc([0, 0], 0.5),
    accent: counted(beams, (i) => [
      [
        polar(0.56, (i - 0.38) * step),
        polar(i % 2 === 0 ? 0.98 : 0.78, i * step),
        polar(0.56, (i + 0.38) * step),
      ],
    ]),
    detail:
      dice('face') < 0.6
        ? [
            ...disc([-0.18, 0.1], 0.06),
            ...disc([0.18, 0.1], 0.06),
            ...band([0, 0.02], 0.26, 0.055, 1.15 * HALF_TURN, 1.85 * HALF_TURN),
          ]
        : band([0, 0], 0.36, 0.06),
  };
}

export function star(dice: Dice): Emblem {
  const points = whole(dice('points'), 4, 8);
  const waist = points === 4 ? 0.28 : 0.38 + 0.05 * (points - 5);
  const step = HALF_TURN / points;
  /** Half of point `i`, on one side of the line to its tip or the other. */
  const facet = (i: number, side: 1 | -1): Shape => {
    const way = HALF_TURN / 2 + 2 * i * step;
    return [[[0, 0], polar(0.98, way), polar(waist, way + side * step)]];
  };
  return {
    figure: counted(points, (i) => [...facet(i, 1), ...facet(i, -1)]),
    accent: counted(points, (i) => facet(i, -1)),
    detail: dice('eye') < 0.4 ? disc([0, 0], 0.13) : [],
  };
}

/** How far round either way a crescent's horns are from the middle of its back, in radians. */
const HORN = 2.1;

export function moon(dice: Dice): Emblem {
  const steps = 16;
  const inside = 0.1 + 0.3 * dice('thin');
  const chord = 0.9 * Math.cos(HALF_TURN - HORN);
  /** A place `t` of the way down the crescent, on its back or `share` of the way out to it. */
  const edge = (t: number, share: number) => {
    const [x, y] = polar(0.9, HALF_TURN - HORN + 2 * HORN * t);
    return [chord + (x - chord) * share, y] as const;
  };
  return {
    figure: counted(steps, (i) => {
      const [a, b] = [i / steps, (i + 1) / steps];
      return [[edge(a, 1), edge(b, 1), edge(b, inside), edge(a, inside)]];
    }),
    accent: set(star(dice).figure, { at: [0.5, 0.06], size: 0.36 }),
    detail: [
      ...disc([-0.6, 0.26], 0.05),
      ...band([-0.72, -0.12], 0.18, 0.05, 1.5 * HALF_TURN, 1.95 * HALF_TURN),
    ],
  };
}
