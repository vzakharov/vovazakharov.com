import { ramp } from '@/scene/shared/lib/ease';

import { plus, times } from '@/cube/entities/world';
import { heading } from '@/cube/features/happenings';

import type { Standing } from '../../../roam';
import { idling, posedFor } from '../../acts';
import { gestured, PER_PIXEL, type Placing, TUCKED } from '../../figure';
import {
  FILLING,
  fullIn,
  type Planned,
  type Round,
  stoodAt,
  stretchAt,
} from '../../night';
import { type Being, NO_STEPS, stepping, WADDLE_LONG, waddled } from './being';

/** Pixels its feet go for a radian it turns on the spot. */
const TURNS = 160;

/** How wet the cat is at `t` of a night: soaked as the mug is filled, dry from under the dryer, or in the end by itself. */
export function wetAt(planned: readonly Planned[], t: number): number {
  let wet = 0;
  for (const { does, from, to } of planned.flatMap(({ deeds }) => deeds)) {
    if (t < from) break;
    if (does === 'fill') {
      const soaked = ramp(t, from + FILLING.over, from + FILLING.over + 3);
      wet = Math.max(wet, soaked) * (1 - ramp(t, from + 200, from + 420));
    }
    if (does === 'dry') wet *= 1 - ramp(t, from + 8, to - 24);
  }
  return wet;
}

/** Where its points are as it stands on the floor. */
const standsAt = ({ u, v, yaw }: Standing): Placing => {
  const turn = heading(yaw);
  return (point) => plus([u, 0, v], turn(times(point, PER_PIXEL)));
};

/** Out in a room, at `t` seconds of the night, the cat as `wet` as it is. */
export function aboutIn(round: Round, t: number, wet: number): Being {
  const stretch = stretchAt(round, t);
  const into = t - stretch.from;
  const stood = stoodAt(stretch, t);
  const stands = standsAt(stood);
  const whole = { stands, placeOf: () => stands };
  if (stretch.does !== 'walk') {
    const now = fullIn(stretch.does, into, stretch.brimful);
    const lasts = stretch.to - stretch.from;
    const pose = posedFor(stretch, idling(t, now, wet), into, lasts);
    return { ...whole, pose, brimful: now, steps: NO_STEPS, sloshing: 0 };
  }
  const { brimful } = stretch;
  const { covered, swivelled, bears, briskness } = stood;
  const turns = swivelled > 0;
  const step = turns ? TURNS * swivelled : covered / PER_PIXEL;
  const strides = turns ? 0.5 * briskness : briskness;
  const pose = gestured(idling(t, brimful, wet), [
    round.foldedAt(stood),
    TUCKED,
  ]);
  return {
    ...whole,
    pose: waddled(pose, step, strides, brimful),
    steps: stepping(step, bears, turns ? 0.24 * strides : strides),
    brimful,
    sloshing:
      0.09 * Math.sin((2 * Math.PI * step) / WADDLE_LONG - 0.8) * briskness,
  };
}
