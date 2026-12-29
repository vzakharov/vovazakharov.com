import { clamp, ramp, smooth } from '@/scene/shared/lib/ease';

import { minus, plus, times, type Vec3 } from '@/cube/entities/world';

import { type Foot, legEnd, PIXEL_OUT, type WalkingLeg } from './body';
import { DRAWN_LEGS, FOOT_OF_IT } from './drawn';
import {
  besideIt,
  type Frame,
  midway,
  onGround,
  type Stance,
  stanceOn,
  standingAt,
  type Track,
} from './ground';
import { EASES, MARKING, STEP_LONG } from './night';

type Feet = Record<WalkingLeg, Foot>;

const eachFoot = (of: (leg: WalkingLeg) => Foot): Feet => ({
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

/** `leg`'s foot put down where it stands at `stance`. */
function putDown(leg: WalkingLeg, stance: Stance): Foot {
  const rest = restOf(leg);
  const { upwards: up } = standingAt(stance);
  const at = onGround(...besideIt(stance, rest.right, rest.front));
  const end = onGround(...besideIt(stance, rest.right + rest.toe, rest.front));
  const off = times(up, SOLE);
  return { at: plus(at, off), toe: minus(end, at) };
}

/** Its feet, all four on the ground at `stance`. */
export const standingFeet = (stance: Stance): Feet =>
  eachFoot((leg) => ({
    ...putDown(leg, stance),
    up: standingAt(stance).upwards,
  }));

/** Its feet off the ground: as drawn in `frame`, at `scale` and `deep`, down on the ground of it by `settled`, and drawn up by `tucked`. */
export const feetOffGround = (
  { at, rightwards: right, upwards: up, facewards: front }: Frame,
  {
    scale,
    deep,
    settled,
    tucked,
  }: Record<'scale' | 'deep' | 'settled' | 'tucked', number>,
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

/** How far through a walk of `lasts` seconds it is at `t`, gathering way at first and losing it at the end. */
export function through(t: number, lasts: number): number {
  const edge = Math.min(EASES, lasts / 2);
  const rises = (s: number) => (s < edge ? (s * s) / (2 * edge) : s - edge / 2);
  const held = clamp(t, 0, lasts);
  const whole = lasts - edge;
  return held < lasts / 2
    ? rises(held) / whole
    : 1 - rises(lasts - held) / whole;
}

/** It on its way along `way`, `share` of it done: where its body is, and its feet, each down where it was put until it is taken up. */
export function walking(way: Track, share: number) {
  const gone = share * (way.footage + MARKING) - MARKING / 2;
  const footing = (leg: WalkingLeg): Foot => {
    const phase = PHASES[leg];
    const steps = gone / STEP_LONG + phase;
    const step = Math.floor(steps);
    const downAt = (nth: number): Foot =>
      putDown(leg, stanceOn(way, (nth + DOWN / 2 - phase) * STEP_LONG));
    const [here, next] = [downAt(step), downAt(step + 1)];
    const swung = smooth(ramp(steps - step, DOWN, 1));
    if (swung === 0) return here;
    const far = Math.hypot(...minus(next.at, here.at));
    const { upwards: up } = standingAt(stanceOn(way, gone));
    return {
      at: midway(
        here.at,
        next.at,
        swung,
        times(up, HIGH * Math.min(1, far / (STEP_LONG / 2))),
      ),
      toe: midway(here.toe, next.toe, swung, [0, 0, 0]),
    };
  };
  return {
    stance: stanceOn(way, gone),
    feet: eachFoot(footing),
    steps: gone / STEP_LONG,
  };
}
