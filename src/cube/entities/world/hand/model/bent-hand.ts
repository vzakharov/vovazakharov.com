import { lerp } from '@/scene/shared/lib/ease';

import {
  cross3 as cross,
  scaled as times,
  unit3 as unit,
  type Vec3,
} from '@/gpu/shared/view';

import {
  blended,
  minus,
  plus,
  type Quad,
  type Room,
  squared,
} from '../../room';
import { type Axes, CM, FINE_HAND, hand } from './hand';
import {
  ARM_GIRTH,
  type HandPose,
  WRISTBAND,
  WRISTBAND_FROM,
} from './hand-shape';
import { loft, type Ring } from './loft';

/** How far back from the wrist, in centimetres, the arm still runs the hand's way. */
const STRAIGHT_FOR = 9;
/** How many rings its bend is made of. */
const RINGS = 9;

/**
 * A hand's quads as `hand` makes them, but for an arm that does not run the
 * hand's way: its sleeve bends from the wrist to `arm`, a shoulder, so that a
 * hand lies flat on a thing its body is over. `pose`'s own sleeve is not used.
 */
export function bentHand(
  wrist: Vec3,
  axes: Axes,
  arm: Vec3,
  scale: number,
  room: Room,
  pose: HandPose,
): Quad[] {
  const cm = scale * CM;
  const [along, across] = axes;
  const [cuff, , wristWide, wristThick] = WRISTBAND_FROM;
  const [armWide, armThick] = ARM_GIRTH;
  const from = plus(wrist, times(along, cuff * cm));
  const turn = plus(from, times(along, -STRAIGHT_FOR * cm));
  const rings = Array.from({ length: RINGS }, (_, nth): Ring => {
    const share = 1 - nth / (RINGS - 1);
    const [near, far] = [blended(from, turn, share), blended(turn, arm, share)];
    const onward = unit(minus(near, far));
    const wide = squared(across, onward);
    return {
      centre: blended(near, far, share),
      wide: times(wide, lerp(wristWide, armWide, share) * cm),
      thick: times(cross(onward, wide), lerp(wristThick, armThick, share) * cm),
    };
  });
  return [
    ...hand(wrist, axes, scale, room, pose, FINE_HAND, WRISTBAND),
    ...loft(rings, room, { surface: 'fabric', sides: FINE_HAND.palmSides }),
  ];
}
