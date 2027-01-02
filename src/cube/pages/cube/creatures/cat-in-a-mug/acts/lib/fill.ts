import { amid } from '@/scene/shared/lib/ease';

import type { Basin } from '@/cube/features/decor';

import {
  type Gesture,
  gestured,
  HOLDING_ON,
  PER_PIXEL,
  type Stance,
  TUCKED,
} from '../../figure';
import { BASIN_OFF, FILLING } from '../../night';
import { CROSS, type Cry, shaken, SHAKES } from './idle';

/** Its hand on the knob of `basin`'s tap, over its lip, as it stands before it, and up there before it goes for it. */
function reachingFor({ tap, lip }: Basin): Record<'at' | 'over', Gesture> {
  const high = tap.highUp / PER_PIXEL + 106;
  const off = (lip.offWall + BASIN_OFF - tap.offWall) / PER_PIXEL - 70;
  return {
    at: {
      lower: [0, 720, -352],
      upper: [0, high - 2, -362],
      hand: [0, high, -off],
      puff: [1, 1, 0],
    },
    over: {
      lower: [0, 720, -350],
      upper: [0, high + 20, -355],
      hand: [0, high + 20, -285],
      puff: [1, 1, 0],
    },
  };
}

/** The mug's own idea: it holds the tap of `basin` down until that runs over into it, `t` seconds in. */
export function filled(idle: Stance, t: number, basin: Basin): Stance {
  const { at, over } = reachingFor(basin);
  return gestured(
    idle,
    [1, TUCKED],
    [amid(t, 1, 6), { nod: [0, -0.7, 0], eyes: [1, -1, 0.5] }],
    [amid(t, 3.2, FILLING.shuts + 4.6, 1.8), over],
    [amid(t, 5, FILLING.shuts + 2.6, 1.8), at],
    [amid(t, 12, 34), { head: [40, 40, 60], eyes: [1.2, -0.9, -0.6] }],
    [amid(t, 30, 82, 0.6), CROSS],
    [
      amid(t, 31, 66, 0.8),
      {
        head: [30, idle.head[1] + 60, 118],
        nod: [0, 0.4, 0.34],
        eyes: [1.3, 0.8, 0.8],
        ...HOLDING_ON,
      },
    ],
    [
      amid(t, SHAKES.fill, SHAKES.fill + SHAKES.lasts, 0.4),
      shaken(t - SHAKES.fill),
    ],
    // There, there.
    [
      amid(t, 74, 84),
      {
        paw: [300 + 26 * Math.abs(Math.sin(Math.PI * 1.4 * t)), 470, 35],
        lean: [-0.06, 0, 0],
        eyes: [0.45, 0, -0.5],
      },
    ],
  );
}

export const FILL_SOUNDS: readonly Cry[] = [
  ['creak', 6.4, 0.25],
  ['mew', 32, 0.8],
  ['mew', 41, 0.5],
  ['creak', FILLING.shuts, 0.25],
  ['rustle', SHAKES.fill, 0.5],
];
