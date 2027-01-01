import { steppingBy } from '../../../roam';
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

const feetBy = steppingBy({ twoSteps: WADDLE_LONG, lifts: PICKS_UP });

/** Its feet on their way, as `steppingBy` has them, in pixels. */
export function stepping(gone: number, way: number, pace: number): Stepping {
  const [right, left] = feetBy(gone, way, pace);
  return { right, left };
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
