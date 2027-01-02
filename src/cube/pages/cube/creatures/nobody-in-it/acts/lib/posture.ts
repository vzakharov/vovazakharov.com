import { clamp } from '@/scene/shared/lib/ease';

import { plus, type Vec3 } from '@/cube/entities/world';
import { heading } from '@/cube/features/happenings';

import type { Standing } from '../../../roam';
import {
  FACE_AS_DRAWN,
  type Gesture,
  type Hair,
  type HeldUp,
  type Leant,
  offPaper,
  PER_UNIT,
  placedAs,
} from '../../figure';

/** A left leg's and a right one's, as they were drawn. */
type Both = readonly [Vec3, Vec3];

/** The whole of it at an instant, all but where each of its hairs has got to. */
export type Posture = {
  held: HeldUp;
  gesture: Gesture;
  feet: Both;
  /** What a hair does by itself, standing where it belongs. */
  hairs: (name: string) => Hair | null;
};

/** How it stands on the floor, and how high up its legs have it. */
export type Stance = Leant & { hoisted: number };

/** Where its legs leave its beard, and their soles: the second was drawn the shorter by a third. */
const HIPS: Both = [
  offPaper({ x: 345, y: 646 }, 0),
  offPaper({ x: 385, y: 637 }, 0),
];
const TOES: Both = [
  offPaper({ x: 350, y: 706 }, 0),
  offPaper({ x: 385, y: 684 }, 0),
];

/** How much shorter that is, in units. */
export const SHORTER = TOES[1][1];

/** What it leans about, in units: its hips. */
const HINGE = 64;

/** How much farther apart its feet are for each room side its legs have it up. */
const STRADDLES = 9;

const STANDS_STILL: Both = [
  [0, 0, 0],
  [0, 0, 0],
];

export const UNLEANING: Stance = { hoisted: 0, scale: 1, nods: 0, tilt: 0 };

/** Where its hips are, as it is `held`. */
export function hipsOf(held: HeldUp): Both {
  const place = placedAs(held);
  return [place(HIPS[0]), place(HIPS[1])];
}

/** Its feet on the floor under it, each put `steps` away from there, forward, up and to its right, in room sides. */
export function planted(
  { u, v, yaw }: Standing,
  { hoisted, scale }: Stance,
  steps: Both = STANDS_STILL,
): Both {
  const turn = heading(yaw);
  const big = PER_UNIT * scale * (1 + STRADDLES * Math.max(0, hoisted));
  const foot = (toe: Vec3, by: Vec3): Vec3 =>
    plus([u, 0, v], turn(plus([0, 0, toe[2] * big], by)));
  return [foot(TOES[0], steps[0]), foot(TOES[1], steps[1])];
}

export const heldOn = (
  { u, v, yaw }: Standing,
  { hoisted, ...stance }: Stance,
): HeldUp => ({ ...stance, stands: [u, hoisted, v], yaw, hinge: HINGE });

/** What its face does of itself at second `t`: the eyes wander, and the one that ran out of its frame runs on. */
export function idling(t: number): Gesture {
  const right = 8 * Math.sin(0.71 * t) + 5 * Math.sin(1.93 * t + 1);
  const up = 5 * Math.sin(0.53 * t + 2) + 2 * Math.sin(1.37 * t);
  return {
    ...FACE_AS_DRAWN,
    look: [clamp(right, -11, 11), up],
    drips: 8 + 3 * Math.sin(0.83 * t),
  };
}

/** How it stands at second `t` with nothing to do: leaning back, since whoever there is to look at is taller. */
export const atEase = (t: number): Stance => ({
  ...UNLEANING,
  nods: -0.13 + 0.02 * Math.sin(1.1 * t),
  tilt: 0.02 * Math.sin(0.67 * t),
});

export const NO_HAIR_ASTIR = (): null => null;
