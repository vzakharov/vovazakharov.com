import {
  blended,
  forward,
  type Heading,
  type InRoomOf,
  minus,
  plus,
  type Quad,
  type Room,
  times,
  unit,
  UP,
  type Vec3,
} from '@/cube/entities/world';

import {
  about,
  bar,
  block,
  distance,
  heading,
  type Made,
  tilted,
  type Turn,
  turned,
} from '../../solid';

/**
 * An arm: swung forward from hanging and spread out from the body, radians,
 * its forearm bent a further `elbow` forward; or held straight out at a point
 * of the room's frame, or `raised` a share of the way to it from hanging.
 */
export type Arm =
  | { armSwing: number; splayed: number; elbow?: number }
  | { toward: Vec3; raised?: number };

/** A leg: its thigh swung forward from hanging, its shin bent back, radians. */
export type Leg = { thigh: number; shinBack: number };

const LEG_DOWN: Leg = { thigh: 0, shinBack: 0 };

/** The left one, then the right. */
type Pair<T> = readonly [left: T, right: T];

/** The room a body stands in, and where in its frame. */
export type StoodIn = InRoomOf & { feet: Vec3 };

/** Where a body stands, and which way it faces. */
export type Faced = StoodIn & Heading;

/** How a figure holds itself from its hips up. */
export type UpperBody = {
  arms: Pair<Arm>;
  /** The head's turn to the figure's right, radians. */
  headTurn: number;
  /** The head's lean to its own right, and how far back it is thrown, radians. */
  headTilt?: number;
  headBack?: number;
  /** The body's lean forward from the hips, radians. */
  bowed: number;
  /**
   * The head off its neck, `share` of the way to having the point `up` of its
   * face, in halves of its height, right before `at`.
   */
  thrown?: { at: Vec3; up: number; share: number };
};

/** How a figure holds itself. */
export type Stance = UpperBody & {
  /** Straight down where not given; the hips stand as high as they allow. */
  legs?: Pair<Leg>;
  /** How far the lower foot is off the ground, in body heights. */
  lift?: number;
};

/** How far from what it is thrown at a head stops, in body heights. */
const STOPS = 0.05;

export const ARM_DOWN = { armSwing: 0, splayed: 0.06 } as const satisfies Arm;

/**
 * What a figure's clothes and its head are made of, and how long its arms are,
 * in body heights, where hands are to be added to them; by default they are
 * whole and end in stumps.
 */
export type Dress = { clothes: Made; flesh: Made; sleeves?: number };

/** What a shop mannequin is moulded of, and every other body a player sees. */
export const DUMMY: Dress = {
  clothes: { stuff: 'plastic', tint: 0xd8_d2_c4 },
  flesh: { stuff: 'plastic', tint: 0xd8_d2_c4 },
};

/** A grown figure's height in room sides: 1.75 m on its own floor. */
export const GROWN = 0.35;

/**
 * How far a figure `tall` reaches from where it stands, whatever its stance:
 * a thing set this far from a wall stays inside the room.
 */
export const reachOf = (tall: number): number => 0.62 * tall;

// Lengths and widths in body heights.
const HIPS = 0.48;
const REACH = 0.36;
const LIMB = 0.1;
/** How much thinner the lower half of a bent limb is, so no two faces meet. */
const TAPER = 0.004;
const ARM = 0.08;
export const TRUNK = { long: 0.34, wide: 0.3, deep: 0.14 } as const;
/** The head from its face back, up, and across. */
const SKULL = { deep: 0.13, tall: 0.14, wide: 0.12 } as const;

/** Where a figure's joints are, in its room's frame, and which way it faces. */
export type Joints = {
  /** Its height, in room sides. */
  stature: number;
  /** Which way it faces, and the way to its right. */
  front: Vec3;
  side: Vec3;
  spine: Vec3;
  hips: Vec3;
  neck: Vec3;
  arms: Pair<Record<'shoulder' | 'elbow' | 'hand', Vec3>>;
  /** The head's middle, and the turn a thing built looking east takes with it. */
  skull: { middle: Vec3; turn: Turn };
};

/** The point of a head's skin `ahead`, `up` and `right` of its middle, in halves of its sides. */
export const onSkull = (
  { skull, stature }: Joints,
  [ahead, up, right]: Vec3,
): Vec3 =>
  plus(
    skull.middle,
    times(
      skull.turn([SKULL.deep * ahead, SKULL.tall * up, SKULL.wide * right]),
      stature / 2,
    ),
  );

/** A figure's boxes from the hips up, by what they are, and the joints they hang on. */
export type UpperHalf = Record<'trunk' | 'arms' | 'skull', Quad[]> & {
  joints: Joints;
};

/** The whole of a figure's boxes. */
export type Body = UpperHalf & { legs: Quad[] };

const DOWN = times(UP, -1);

/** How far below the hips `leg`'s foot comes, its edge included, in body heights. */
function dropOf({ thigh, shinBack }: Leg): number {
  const shin = thigh - shinBack;
  return (
    (HIPS / 2) * (Math.cos(thigh) + Math.cos(shin)) +
    (LIMB / 2) * Math.abs(Math.sin(shin))
  );
}

/**
 * A figure of boxes standing at `feet`, looking along `yaw`: two legs, a
 * trunk, two arms and a head.
 */
export function bodyOf(
  room: Room,
  feet: Vec3,
  yaw: number,
  tall: number,
  {
    arms,
    headTurn,
    headTilt = 0,
    headBack = 0,
    bowed,
    legs = [LEG_DOWN, LEG_DOWN],
    lift = 0,
    thrown,
  }: Stance,
  { clothes, flesh, sleeves = REACH }: Dress,
): Body {
  const ahead = forward(yaw);
  const right = forward(yaw + Math.PI / 2);
  const stands = Math.max(...legs.map((leg) => dropOf(leg))) + lift;
  const hips = plus(feet, times(UP, stands * tall));
  const spine = tilted(UP, ahead, bowed);
  const neck = plus(hips, times(spine, TRUNK.long * tall));
  /** A limb hung at `from`, each half going its `way`: one box while it is straight. */
  const limb = (
    from: Vec3,
    ways: Pair<Vec3>,
    [long, wide]: readonly [number, number],
    side: Vec3,
  ) => {
    const half = (at: Vec3, way: Vec3) =>
      plus(at, times(way, (long / 2) * tall));
    const bend = half(from, ways[0]);
    const end = half(bend, ways[1]);
    const boxed = (ends: Pair<Vec3>, thick: number) =>
      bar(room, ends, [thick * tall, thick * tall], side, clothes);
    return {
      bend,
      end,
      quads:
        distance(ways[0], ways[1]) < 1e-3
          ? boxed([end, from], wide)
          : [...boxed([bend, from], wide), ...boxed([end, bend], wide - TAPER)],
    };
  };

  const leg = ({ thigh, shinBack }: Leg, side: number): Quad[] =>
    limb(
      plus(hips, times(right, side * 0.075 * tall)),
      [tilted(DOWN, ahead, thigh), tilted(DOWN, ahead, thigh - shinBack)],
      [HIPS, LIMB],
      right,
    ).quads;

  const held = (arm: Arm, side: number) => {
    const out = times(right, side);
    const shoulder = plus(
      plus(neck, times(spine, -0.04 * tall)),
      times(out, 0.19 * tall),
    );
    const reaching = (swing: number, splayed: number) =>
      tilted(tilted(DOWN, ahead, swing), out, splayed);
    const ways = (): Pair<Vec3> => {
      if ('toward' in arm) {
        const { toward, raised = 1 } = arm;
        const way = unit(blended(DOWN, unit(minus(toward, shoulder)), raised));
        return [way, way];
      }
      const { armSwing, splayed, elbow = 0 } = arm;
      return [reaching(armSwing, splayed), reaching(armSwing + elbow, splayed)];
    };
    const {
      bend: elbow,
      end: hand,
      quads,
    } = limb(shoulder, ways(), [sleeves, ARM], ahead);
    return { joints: { shoulder, elbow, hand }, quads };
  };
  const left = held(arms[0], -1);
  const other = held(arms[1], 1);

  const lean = turned(about([1, 0, 0], headTilt), heading(yaw + headTurn));
  const turn = turned(about([0, 0, 1], headBack), lean);
  const seated = plus(
    plus(neck, times(spine, 0.012 * tall)),
    times(lean(UP), 0.07 * tall),
  );
  const middle =
    thrown === undefined
      ? seated
      : blended(
          seated,
          minus(
            thrown.at,
            times(
              turn([SKULL.deep / 2 + STOPS, (SKULL.tall / 2) * thrown.up, 0]),
              tall,
            ),
          ),
          thrown.share,
        );
  return {
    legs: [...leg(legs[0], -1), ...leg(legs[1], 1)],
    trunk: bar(
      room,
      [hips, neck],
      [TRUNK.wide * tall, TRUNK.deep * tall],
      right,
      clothes,
    ),
    arms: [...left.quads, ...other.quads],
    skull: block(
      room,
      middle,
      [SKULL.deep * tall, SKULL.tall * tall, SKULL.wide * tall],
      turn,
      flesh,
    ),
    joints: {
      stature: tall,
      front: ahead,
      side: right,
      spine,
      hips,
      neck,
      arms: [left.joints, other.joints],
      skull: { middle, turn },
    },
  };
}

/** `bodyOf`'s boxes alone. */
export function figureAt(...args: Parameters<typeof bodyOf>): Quad[] {
  const { legs, trunk, arms, skull } = bodyOf(...args);
  return [...legs, ...trunk, ...arms, ...skull];
}
