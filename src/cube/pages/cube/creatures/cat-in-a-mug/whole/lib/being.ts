import { clamp01, lerp, smooth } from '@/scene/shared/lib/ease';

import type { Vec3 } from '@/cube/entities/world';

import type { Held, Part, Placing, Stance, Stepping } from '../../figure';

/** It as it is at an instant: how it holds itself, and where in the room that is. */
export type Being = Held & {
  /** How the water swings of itself. */
  sloshing: number;
  /** Where its points are, as the whole of it stands. */
  stands: Placing;
  /** Where a part's are, null while that is on the paper. */
  placeOf: (part: Part) => Placing | null;
};

/** Pixels it goes in two steps, and how high it picks its feet up. */
export const WADDLE_LONG = 260;
const PICKS_UP = 34;

export const NO_STEPS: Stepping = { right: [0, 0, 0], left: [0, 0, 0] };

/** Its feet `gone` pixels into a way, `way` radians to the right of where it looks, at `pace` of its walk: one stands while the other is put forward. */
export function stepping(gone: number, way: number, pace: number): Stepping {
  const reach = (WADDLE_LONG / 2) * Math.min(1, 2.5 * pace);
  const foot = (phase: number): Vec3 => {
    const into = phase - Math.floor(phase);
    const swing = clamp01(2 * into - 1);
    const along = into < 0.5 ? 0.5 - 2 * into : lerp(-0.5, 0.5, smooth(swing));
    const up = Math.sin(Math.PI * swing) * PICKS_UP * Math.min(1, 4 * pace);
    return [reach * along * Math.cos(way), up, reach * along * Math.sin(way)];
  };
  const phase = gone / WADDLE_LONG;
  return { right: foot(phase), left: foot(phase + 0.5) };
}

/** `pose` waddling: rocked over whichever foot stands, `pace` as in `stepping`. */
export function waddled(
  pose: Stance,
  gone: number,
  pace: number,
  brimful: number,
): Stance {
  const rock =
    Math.sin((2 * Math.PI * gone) / WADDLE_LONG) * Math.min(1, 2 * pace);
  const [bowed, rocked, twisted] = pose.lean;
  const [bow, turn, tilt] = pose.nod;
  const lean = 0.085 - 0.04 * brimful;
  return {
    ...pose,
    lean: [bowed, rocked + lean * rock, twisted + 0.05 * rock],
    nod: [bow, turn, tilt - 0.7 * lean * rock],
  };
}
