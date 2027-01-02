import type { Vec3 } from '@/cube/entities/world';

import { hipsOf, type Posture } from '../../acts';
import { isHair, type Leg, placedAs, type Placing } from '../../figure';
import { type Followed, hairAt } from '../../outing';

/** It as it is at an instant: how it holds itself, where each part of it is, null for one on the paper, and its legs. */
export type Being = {
  posture: Posture;
  placeOf: (part: string) => Placing | null;
  legs: readonly Leg[];
};

/** The way it faces, as a direction in the room. */
export const facesOf = ({ held: { yaw } }: Posture): Vec3 => [
  Math.cos(yaw),
  0,
  Math.sin(yaw),
];

/** All of it, off the paper, at second `t` of the night `followed` tells. */
export function wholeAt(followed: Followed, t: number): Being {
  const posture = followed.postureAt(t);
  const { held, feet } = posture;
  const stands = placedAs(held);
  const faces = facesOf(posture);
  const { scale } = held;
  const [left, right] = hipsOf(held);
  return {
    posture,
    placeOf: (part) => (isHair(part) ? hairAt(followed, part, t) : stands),
    legs: [
      { which: 0, hip: left, sole: feet[0], forwards: faces, scale },
      { which: 1, hip: right, sole: feet[1], forwards: faces, scale },
    ],
  };
}
