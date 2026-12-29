import { lerp } from '@/scene/shared/lib/ease';

import {
  blended,
  type Eastward,
  forward,
  type Heading,
  type Located,
  minus,
  plus,
  times,
  UP,
  type Vec3,
  WALL_HALF,
} from '@/cube/entities/world';
import { about, type Turn, turned } from '@/cube/features/happenings';

/**
 * A stance on what it walks on, the floor and the north wall as one sheet
 * unrolled: `south` of the wall's face it is floor, and north of it that far up
 * the wall. On the wall, facing east, it has the crown of its head up.
 */
export type Stance = Eastward & Heading;

/** The way something's face looks. */
export type Fronted = { facewards: Vec3 };

/** Which way a thing stands: `right` as whoever faces it has it, and `up` out of what it stands on. */
type Ways = Fronted & { rightwards: Vec3; upwards: Vec3 };

/** Those ways, from the point it stands on. */
export type Frame = Ways & Located;

/** How far off the corner it begins to lean into the wall, and how far up it has straightened out of it. */
const BEND = 0.11;

/** The point `[east, south]` of the unrolled sheet, in the room. */
export const onGround = (east: number, south: number): Vec3 =>
  south >= WALL_HALF ? [east, 0, south] : [east, WALL_HALF - south, WALL_HALF];

/** The way `right` and `front` go over the unrolled sheet, at a `yaw`. */
const waysAt = (yaw: number) => ({
  right: forward(yaw - Math.PI / 2),
  front: forward(yaw),
});

/** The point of the sheet `right` and `front` of a stance. */
export function besideIt(
  { east, south, yaw }: Stance,
  right: number,
  front: number,
): readonly [east: number, south: number] {
  const ways = waysAt(yaw);
  return [
    east + ways.right[0] * right + ways.front[0] * front,
    south + ways.right[2] * right + ways.front[2] * front,
  ];
}

/** How it stands at a stance: level on the floor, straight out of the wall, and leaning from the one to the other in the corner. */
export function standingAt({ east, south, yaw }: Stance): Frame {
  const upTheWall = WALL_HALF - south;
  const { right, front } = waysAt(yaw);
  if (upTheWall <= -BEND) {
    return {
      at: [east, 0, south],
      rightwards: right,
      upwards: UP,
      facewards: front,
    };
  }
  const bent = Math.min(1, (upTheWall + BEND) / (2 * BEND));
  const angle = (bent * Math.PI) / 2;
  // Its feet follow a quarter of a circle that touches the floor and the wall.
  const at: Vec3 = [
    east,
    BEND * (1 - Math.cos(angle)) + Math.max(0, upTheWall - BEND),
    WALL_HALF + BEND * (1 - Math.sin(angle)),
  ];
  const tip = about([1, 0, 0], angle);
  return {
    at,
    rightwards: tip(right),
    upwards: tip(UP),
    facewards: tip(front),
  };
}

/** `frame` turned about its own foot. */
export const turnedFrame = (
  { rightwards: right, upwards: up, facewards: front }: Ways,
  at: Vec3,
  turn: Turn,
): Frame => ({
  at,
  rightwards: turn(right),
  upwards: turn(up),
  facewards: turn(front),
});

/** How a body is held over its feet: raised and moved, in room sides, and leaning, in radians. */
export type Held = {
  raisedBy: number;
  sidewaysBy: number;
  forwardsBy: number;
  /** Towards its crown's side: at π/2 its face is upright. */
  rolledBy: number;
  /** Bowing the way it faces. */
  bowedBy: number;
  /** About its own up. */
  twistedBy: number;
};

/** The frame of a body held over `ground`, leaning about the point `hips` over its foot. */
export function heldOver(ground: Frame, hips: number, held: Held): Frame {
  const { at, rightwards: right, upwards: up, facewards: front } = ground;
  const turn = turned(
    about(up, held.twistedBy),
    about(front, held.rolledBy),
    about(right, held.bowedBy),
  );
  const pivot = plus(
    plus(at, times(up, hips + held.raisedBy)),
    plus(times(right, held.sidewaysBy), times(front, held.forwardsBy)),
  );
  return turnedFrame(ground, minus(pivot, times(turn(up), hips)), turn);
}

/** What stands in a frame: the point `[right, up, front]` of it, in the room. */
export const inFrame = (
  { at, rightwards: right, upwards: up, facewards: front }: Frame,
  [x, y, z]: Vec3,
): Vec3 => plus(plus(plus(at, times(right, x)), times(up, y)), times(front, z));

/** How long a turn is to the feet, in room sides a radian. */
const TURNING = 0.055;

/** A walk through `stances`, straight between each two. */
export type Track = { stances: readonly Stance[]; footage: number };

const stepOf = (a: Stance, b: Stance): number =>
  Math.hypot(b.east - a.east, b.south - a.south) +
  TURNING * Math.abs(b.yaw - a.yaw);

export const track = (stances: readonly Stance[]): Track => ({
  stances,
  footage: stances
    .slice(1)
    .reduce((sum, to, nth) => sum + stepOf(stances[nth] ?? to, to), 0),
});

/** Where on `track` it is `gone` along it, held to its ends. */
export function stanceOn({ stances }: Track, gone: number): Stance {
  let left = gone;
  let from = stances[0];
  if (from === undefined) throw new Error('A walk to nowhere');
  for (const to of stances.slice(1)) {
    const long = stepOf(from, to);
    if (left < long) {
      const share = Math.max(0, left) / long;
      return {
        east: lerp(from.east, to.east, share),
        south: lerp(from.south, to.south, share),
        yaw: lerp(from.yaw, to.yaw, share),
      };
    }
    left -= long;
    from = to;
  }
  return from;
}

/** `yaw` by whole turns the nearest to `beside`. */
export const nearestYaw = (yaw: number, beside: number): number =>
  yaw - 2 * Math.PI * Math.round((yaw - beside) / (2 * Math.PI));

/** The yaw it goes to `to` at, the crown of its head first. */
export const crownFirst = (from: Stance, to: Eastward): number =>
  nearestYaw(
    Math.atan2(to.south - from.south, to.east - from.east) + Math.PI / 2,
    from.yaw,
  );

export const midway = (a: Vec3, b: Vec3, share: number, hop: Vec3): Vec3 =>
  plus(blended(a, b, share), times(hop, Math.sin(Math.PI * share)));
