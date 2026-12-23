import { lerp } from '@/scene/shared/lib/ease';

import {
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
  between,
  block,
  forward,
  heading,
  type Made,
  tilted,
  type Turn,
  turned,
} from '../../solid';

/**
 * An arm, one stiff box from the shoulder: swung forward from hanging and
 * spread out from the body, radians, or held at a point of the room's frame.
 */
export type Arm = { armSwing: number; splayed: number } | { toward: Vec3 };

/** The left one, then the right. */
type Pair<T> = readonly [left: T, right: T];

/** The room a body stands in, and where in its frame. */
export type StoodIn = InRoomOf & { feet: Vec3 };

/** How a figure holds itself. */
export type Stance = {
  arms: Pair<Arm>;
  /** The head's turn to the figure's right, radians. */
  headTurn: number;
  /** The head's lean to its own right, and how far back it is thrown, radians. */
  headTilt?: number;
  headBack?: number;
  /** The body's lean forward from the hips, radians. */
  bowed: number;
  /** How far each leg, one stiff box from the hip, is swung forward, radians. */
  legs?: Pair<number>;
  /**
   * How much of their standing height the hips keep as the legs part, 0 to 1:
   * at 0 they sink and a foot stays down, at 1 both feet leave the ground.
   */
  springs?: number;
  /**
   * The head off its neck, `share` of the way to having the point `up` of its
   * face, in halves of its height, right before `at`.
   */
  thrown?: { at: Vec3; up: number; share: number };
};

/** How far from what it is thrown at a head stops, in body heights. */
const STOPS = 0.05;

export const ARM_DOWN = { armSwing: 0, splayed: 0.06 } as const satisfies Arm;

/** What a figure's clothes and its head are made of. */
export type Dress = { clothes: Made; flesh: Made };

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
const ARM = 0.08;
const TRUNK = { long: 0.34, wide: 0.3, deep: 0.14 } as const;
/** The head from its face back, up, and across. */
export const SKULL = { deep: 0.13, tall: 0.14, wide: 0.12 } as const;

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
  arms: Pair<Record<'shoulder' | 'hand', Vec3>>;
  /** The head's middle, and the turn a thing built looking east takes with it. */
  skull: { middle: Vec3; turn: Turn };
};

/** A figure's boxes from the hips up, by what they are, and the joints they hang on. */
export type UpperHalf = Record<'trunk' | 'arms' | 'skull', Quad[]> & {
  joints: Joints;
};

/** The whole of a figure's boxes. */
export type Body = UpperHalf & { legs: Quad[] };

const DOWN = times(UP, -1);

/** How far below the hips the foot of a leg `swung` so comes, its edge included, in body heights. */
const dropOf = (swung: number): number =>
  HIPS * Math.cos(swung) + (LIMB / 2) * Math.abs(Math.sin(swung));

/**
 * A figure of boxes standing at `feet`, looking along `yaw`: two legs, a
 * trunk, two arms and a head, none of which bends.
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
    legs = [0, 0],
    springs = 0,
    thrown,
  }: Stance,
  { clothes, flesh }: Dress,
): Body {
  const ahead = forward(yaw);
  const right = forward(yaw + Math.PI / 2);
  const sunk = Math.max(...legs.map((swung) => dropOf(swung)));
  const stands = Math.max(sunk, lerp(sunk, HIPS, springs));
  const hips = plus(feet, times(UP, stands * tall));
  const spine = tilted(UP, ahead, bowed);
  const neck = plus(hips, times(spine, TRUNK.long * tall));
  const limb = (from: Vec3, to: Vec3, wide: number, side: Vec3): Quad[] =>
    bar(room, [from, to], [wide * tall, wide * tall], side, clothes);

  const leg = (swung: number, side: number): Quad[] => {
    const hip = plus(hips, times(right, side * 0.075 * tall));
    const foot = plus(hip, times(tilted(DOWN, ahead, swung), HIPS * tall));
    return limb(foot, hip, LIMB, right);
  };

  const held = (arm: Arm, side: number) => {
    const out = times(right, side);
    const shoulder = plus(
      plus(neck, times(spine, -0.04 * tall)),
      times(out, 0.19 * tall),
    );
    const along =
      'toward' in arm
        ? unit(minus(arm.toward, shoulder))
        : tilted(tilted(DOWN, ahead, arm.armSwing), out, arm.splayed);
    const hand = plus(shoulder, times(along, REACH * tall));
    return {
      joints: { shoulder, hand },
      quads: limb(shoulder, hand, ARM, ahead),
    };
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
      : between(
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
