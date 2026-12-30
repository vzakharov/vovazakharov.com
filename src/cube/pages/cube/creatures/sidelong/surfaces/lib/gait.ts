import { clamp01, ramp, smooth } from '@/scene/shared/lib/ease';

import {
  blended,
  forward,
  type InRoom,
  minus,
  plus,
  times,
  unit,
  type Vec3,
} from '@/cube/entities/world';

import type { Standing } from '../../../roam';
import {
  DRAWN_LEGS,
  type Foot,
  FOOT_OF_IT,
  type Footed,
  type Frame,
  type Grown,
  legEnd,
  midway,
  PIXEL_OUT,
  type WalkingLeg,
} from '../../figure';
import {
  faceUnder,
  type Perch,
  pointOf,
  standingAt,
  type Strip,
  unrolled,
} from './strip';
import type { Track } from './track';

type Feet = Footed['feet'];

export const eachFoot = (of: (leg: WalkingLeg) => Foot): Feet => ({
  'left-side': of('left-side'),
  'left-under': of('left-under'),
  'right-side': of('right-side'),
  'right-under': of('right-under'),
});

/** Where a foot stands beside the middle of it, to its right and before it, and how far its toe goes on, in room sides. */
function restOf(leg: WalkingLeg) {
  const [right, down, front] = legEnd(DRAWN_LEGS[leg]);
  const [toe, tip] = DRAWN_LEGS[leg].toe;
  return {
    right: (right - FOOT_OF_IT[0]) * PIXEL_OUT,
    up: (FOOT_OF_IT[1] - down) * PIXEL_OUT,
    front: front * PIXEL_OUT,
    toe: (toe - right) * PIXEL_OUT,
    tip: (down - tip) * PIXEL_OUT,
  };
}

/** Half a leg's line: how far off the ground its middle runs. */
const SOLE = 0.002;

/** The place so far to the right of a stance and before it. */
function besideIt(
  { u, v, yaw }: Standing,
  right: number,
  front: number,
): InRoom {
  const [aside, ahead] = [forward(yaw - Math.PI / 2), forward(yaw)];
  return {
    u: u + aside[0] * right + ahead[0] * front,
    v: v + aside[2] * right + ahead[2] * front,
  };
}

/** `leg`'s foot put down where it stands at a stance on `strip`. */
function putDown(leg: WalkingLeg, strip: Strip, stance: Standing): Foot {
  const rest = restOf(leg);
  const under = besideIt(stance, rest.right, rest.front);
  const up = (strip[faceUnder(strip, under)] ?? strip[0]).out;
  const at = pointOf(strip, under);
  const end = pointOf(
    strip,
    besideIt(stance, rest.right + rest.toe, rest.front),
  );
  return { at: plus(at, times(up, SOLE)), toe: minus(end, at), up };
}

/** How it stands somewhere, all four feet down. */
export function perchedAt({ face, stands }: Perch): {
  ground: Frame;
  feet: Feet;
} {
  const strip = unrolled([face]);
  return {
    ground: standingAt(strip, stands),
    feet: eachFoot((leg) => putDown(leg, strip, stands)),
  };
}

/** How its feet are off the ground: `downBy` of the way down to it from where they are drawn, and so far `tucked` up. */
type OffGround = Grown & { downBy: number; tucked: number };

/** Its feet off the ground: as drawn in `frame`. */
export const feetOffGround = (
  { at, rightwards: right, upwards: up, facewards: front }: Frame,
  { bigness: scale, solidity: deep, downBy: settled, tucked }: OffGround,
): Feet =>
  eachFoot((leg) => {
    const rest = restOf(leg);
    const along = (x: number, y: number, z: number): Vec3 =>
      plus(
        plus(times(right, x * scale), times(up, y * scale)),
        times(front, z * scale * deep),
      );
    return {
      at: plus(
        at,
        along(
          rest.right * (1 - 0.35 * tucked),
          rest.up * (1 - settled) + SOLE * settled + 0.03 * tucked,
          rest.front,
        ),
      ),
      toe: along(rest.toe, rest.tip * (1 - settled) - 0.008 * tucked, 0),
      ...(settled === 1 && tucked === 0 ? { up } : {}),
    };
  });

/** The share of a step a foot is down for, how high it goes over the rest, and which feet go together. */
const DOWN = 0.55;
const HIGH = 0.018;
const PHASES: Readonly<Record<WalkingLeg, number>> = {
  'left-side': 0,
  'right-under': 0,
  'right-side': 0.5,
  'left-under': 0.5,
};

/** How many steps after any whole or half of one it has all four feet down. */
export const ALL_DOWN = 0.025;

/** How far before it sets off, and past where it stops, its feet go, in steps: whichever foot is up by then comes down where it stands. */
export const MARKING = 0.75;

/** How it steps: how far a step takes it, in room sides, and how far along its way one begins. */
export type Stepping = { stepLong: number; stepsFrom: number };

/** It on its way along `track`, so far gone: where its body is, and its feet, each down where it was put until it is taken up. */
export function stepped(
  { strip, at: stoodAt }: Track,
  gone: number,
  { stepLong: stride, stepsFrom }: Stepping,
) {
  const all = (gone - stepsFrom) / stride;
  const ground = standingAt(strip, stoodAt(gone));
  const feet = eachFoot((leg) => {
    const phase = PHASES[leg];
    const step = Math.floor(all + phase);
    const downAt = (nth: number): Foot =>
      putDown(
        leg,
        strip,
        stoodAt((nth + DOWN / 2 - phase) * stride + stepsFrom),
      );
    const [here, next] = [downAt(step), downAt(step + 1)];
    const swung = smooth(ramp(all + phase - step, DOWN, 1));
    if (swung === 0) return here;
    const far = Math.hypot(...minus(next.at, here.at));
    const hop = HIGH * clamp01(far / (stride / 2));
    return {
      at: midway(here.at, next.at, swung, times(ground.upwards, hop)),
      toe: blended(here.toe, next.toe, swung),
      up: unit(
        blended(here.up ?? ground.upwards, next.up ?? ground.upwards, swung),
      ),
    };
  });
  return { ground, feet, steps: all };
}
