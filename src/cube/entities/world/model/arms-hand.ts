import { cross3 as cross, type Vec3 } from '@/gpu/shared/view';

import { handAxes, type WhichHand } from './grip';
import { CM, type Fineness, hand } from './hand';
import { CUFF, HAND_LOOSE } from './hand-shape';
import { type Quad, squared } from './quad';
import type { Room } from './room';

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

/** `side`'s hand held loose at the origin, reaching along x, its palm facing up. */
const shaped = (side: WhichHand): readonly Quad[] =>
  hand(
    [OUT * CM, 0, 0],
    handAxes([1, 0, 0], [0, 1, 0], side),
    1,
    NOWHERE,
    HAND_LOOSE,
    COARSE,
    CUFF,
  );

/** Shaped once: an arm carries its hand about as it is, and shaping one costs far more. */
const SHAPED = { left: shaped('left'), right: shaped('right') } as const;

/**
 * The hand an arm of another body ends in, out of a short cuff: the arm's end
 * is `at`, it reaches `along`, a unit vector, and the palm faces `palm` as
 * nearly as that lets it. Held loose, whatever its owner's does.
 */
export function armsHand(
  at: Vec3,
  along: Vec3,
  palm: Vec3,
  side: WhichHand,
  scale: number,
  room: Room,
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
  return SHAPED[side].map((quad) => {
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
