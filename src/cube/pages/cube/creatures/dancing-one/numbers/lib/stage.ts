import { lerp } from '@/scene/shared/lib/ease';

import type { Vec3 } from '@/cube/entities/world';

import { type Body, type Feet, moved, type Pair } from '../../figure';
import { landed, type Stepped, type Struck, type Thrown } from './steps';

/** An instant of a number: `sec` seconds into it, `outOf` those it takes. */
type Timed = { sec: number; outOf: number };

/** How much of the night is over, 0 to 1. */
export type LateBy = { nightSpent: number };

/** What a number goes by beside the clock: its chances, and how late it is. */
export type Chanced = Thrown & LateBy;

type Stage = Timed & Chanced;

/** What both of them are doing, and what is heard of it. */
export type Shown = Pair & { struck: Struck[] };

/** One thing the two of them do of a night. */
export type Number = (stage: Stage) => Shown;

/** Looking to the door, which a player comes in by. */
export const TO_DOOR = -Math.PI / 2;

/** How loud the feet are on the tiles. */
export const LOUD = 0.34;

export const floorOf = ({ u, v, up }: Body | Feet): Vec3 => [u, up, v];

/** The taps of `steps` at `t`, off the floor under `feet`. */
export const taps = (
  steps: (beat: number) => Stepped | null,
  t: number,
  feet: Feet,
  loudness = LOUD,
): Struck[] =>
  landed(steps, t, { cue: 'knock', loudness, source: floorOf(feet) });

/** How it stirs with nothing to do. */
export const swaying = (t: number): Partial<Body> => ({
  lean: 0.025 * Math.sin(t * 1.1),
  nod: 0.06 * Math.sin(t * 0.7),
});

/** A leap from `from` to `to`, `share` of the way through it, `high` room sides over the straight line. */
export function leapt(
  feet: Feet,
  [from, to]: readonly [Vec3, Vec3],
  share: number,
  high = 0.05,
): Feet {
  const tucked = 4 * share * (1 - share);
  return moved(
    {
      ...feet,
      u: lerp(from[0], to[0], share),
      up: lerp(from[1], to[1], share) + high * tucked,
      v: lerp(from[2], to[2], share),
    },
    { leftUp: 40 * tucked, rightUp: 40 * tucked, leftAside: 40 * tucked },
  );
}
