import { cross3 as cross, scaled as times, type Vec3 } from '@/gpu/shared/view';

import { plus, type Quad, type Room, squared, type ThingAt } from '../../room';
import { handAxes, type WhichHand } from './grip';
import { CM, type Fineness, hand, inAxes } from './hand';
import { CUFF, HAND_LOOSE, type HandPose } from './hand-shape';
import { acrossPinch, PINCH_AT, PINCH_AXIS, pinched } from './pinch';

/** As a hand on another body is seen: the bones it bends at, and its nails. */
const COARSE: Fineness = {
  digitSides: 4,
  palmSides: 6,
  kept: { digit: [0, 2, 4, 7, 9], nail: [0, 2], palm: [0, 2, 4, 5, 7] },
};

/**
 * How far out of the arm's end its wrist is, in centimetres of a whole body:
 * enough for whoever looks down past the edge of the arm to see the cuff.
 */
const OUT = 7;

/** Stands in for a room until `armsHand` gives the hand its arm's. */
const NOWHERE: Room = { n: 1, x: 0n, y: 0n };

/** `side`'s hand held as `pose` at the origin, reaching along x, its palm facing up. */
const shaped = (side: WhichHand, pose: HandPose): readonly Quad[] =>
  hand(
    [OUT * CM, 0, 0],
    handAxes([1, 0, 0], [0, 1, 0], side),
    1,
    NOWHERE,
    pose,
    COARSE,
    CUFF,
  );

/** Shaped once: an arm carries its hand about as it is, and shaping one costs far more. */
const SHAPED = {
  loose: {
    left: shaped('left', HAND_LOOSE),
    right: shaped('right', HAND_LOOSE),
  },
  pinching: {
    left: shaped('left', pinched(1)),
    right: shaped('right', pinched(1)),
  },
} as const;

/**
 * The hand an arm of another body ends in, out of a short cuff: the arm's end
 * is `at`, it reaches `along`, a unit vector, and the palm faces `palm` as
 * nearly as that lets it. Loose or `pinching`, as its body holds something or
 * not, whatever else its owner's does.
 */
export function armsHand(
  at: Vec3,
  along: Vec3,
  palm: Vec3,
  side: WhichHand,
  scale: number,
  room: Room,
  does: keyof typeof SHAPED = 'loose',
): Quad[] {
  const [ax, ay, az] = along;
  const up = squared(palm, along);
  const [bx, by, bz] = up;
  const [cx, cy, cz] = cross(along, up);
  const [x, y, z] = at;
  // `inAxes` written out: it makes five lists a point, on every frame.
  const turned = ([a, b, c]: Vec3): Vec3 => [
    ax * a + bx * b + cx * c,
    ay * a + by * b + cy * c,
    az * a + bz * b + cz * c,
  ];
  const placed = (point: Vec3): Vec3 => {
    const [east, high, south] = turned(point);
    return [x + east * scale, y + high * scale, z + south * scale];
  };
  const each = (
    [a, b, c, d]: Quad['corners'],
    to: (v: Vec3) => Vec3,
  ): Quad['corners'] => [to(a), to(b), to(c), to(d)];
  return SHAPED[does][side].map((quad) => {
    const {
      corners,
      normal,
      normals = [normal, normal, normal, normal],
    } = quad;
    return {
      ...quad,
      corners: each(corners, placed),
      normal: turned(normal),
      normals: each(normals, turned),
      room,
    };
  });
}

/** Where a thing is that an `armsHand` so held has by its middle while `pinching`, its face to the thumb. */
export function armsPinch(
  at: Vec3,
  along: Vec3,
  palm: Vec3,
  side: WhichHand,
  scale: number,
): ThingAt {
  const axes = handAxes(along, palm, side);
  const off = inAxes(axes, plus([OUT, 0, 0], PINCH_AT));
  return {
    centred: plus(at, times(off, CM * scale)),
    lengthwise: inAxes(axes, PINCH_AXIS),
    faceward: acrossPinch(axes),
  };
}
