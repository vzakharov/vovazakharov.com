import {
  cross3 as cross,
  scaled as times,
  unit3 as unit,
  type Vec3,
} from '@/gpu/shared/view';

import { type Axes, CM, hand, inAxes } from './hand';
import { RUNG_AT, RUNG_GRIP } from './hand-shape';
import { minus, type Quad, squared } from './quad';
import type { Room } from './room';

export type WhichHand = 'left' | 'right';

/** The axes of a hand reaching `along`, a unit vector, its palm facing `palm` as nearly as that lets it. */
export function handAxes(along: Vec3, palm: Vec3, side: WhichHand): Axes {
  const through = squared(palm, along);
  return [
    along,
    side === 'right' ? cross(along, through) : cross(through, along),
    through,
  ];
}

/**
 * One hand closed round a rung, in its room's frame: the rung's middle under
 * the hand is `at`, the palm faces `palm` as nearly as the arm from `arm` —
 * an elbow or a shoulder — lets it, and the rung runs square to both. The
 * thumb of a right hand lies to the left of a palm that faces away.
 */
export function grippingHand(
  at: Vec3,
  palm: Vec3,
  arm: Vec3,
  side: WhichHand,
  scale: number,
  room: Room,
): Quad[] {
  const axes = handAxes(unit(minus(at, arm)), palm, side);
  const wrist = minus(at, times(inAxes(axes, RUNG_AT), scale * CM));
  return hand(wrist, axes, scale, room, {
    ...RUNG_GRIP,
    sleeve: Math.hypot(...minus(wrist, arm)) / (scale * CM),
  });
}
