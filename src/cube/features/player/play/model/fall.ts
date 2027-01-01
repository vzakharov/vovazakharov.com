import { pick } from '@/kernel/shared/lib/collections';

import {
  descend,
  DROP,
  fromHole,
  groundAt,
  HOLE_SIDE,
  holeMiddle,
  type InRoom,
  type Pose,
  type Quarter,
} from '@/cube/entities/world';

import {
  type Acting,
  type Dropping,
  EYE_HEIGHT,
  type Input,
  NO_CUES,
  noWalk,
  type Player,
  radiusAt,
  rise,
  standingAt,
  step,
  type Ways,
} from '../../body';
import { SMALL } from './shrink';

/** The speed a hop leaves the slab at, upward, in room sides a second. */
const HOP_UP = 0.16;

/** Gravity on a shrunk body, in its floor's room sides per s²: 8 m/s² to it. */
const GRAVITY_SIDES = 0.8;

/** Seconds a hop spends over the slab, in which the body gets over the hole. */
export const HOP_TIME = (2 * HOP_UP) / GRAVITY_SIDES;

/** The speed the feet reach the slab below at, in room sides a second, hopping from ground `over` their floor's level. */
export const landSpeed = (over: number): number =>
  Math.hypot(HOP_UP, Math.sqrt(2 * GRAVITY_SIDES * (DROP + over)));

/** Seconds from that hop to the slab below. */
export const landAt = (over: number): number =>
  (HOP_UP + landSpeed(over)) / GRAVITY_SIDES;

/** The feet's height off their floor's level `t` seconds into that hop: up, then down the shaft. */
export const feetAt = (t: number, over: number): number =>
  Math.max(-DROP, over + HOP_UP * t - (GRAVITY_SIDES / 2) * t * t);

/** How much lower the ground may be than a step before without the body coming off it: under half the way down to a track. */
export const STEP_DOWN = 0.08;

/** Feet `dt` seconds further on their way down, a body's of `scale`. */
export function dropped(
  { feet, speed }: Dropping,
  dt: number,
  scale: number,
): Dropping {
  const faster = speed + (GRAVITY_SIDES / SMALL) * scale * dt;
  return { feet: feet - ((speed + faster) / 2) * dt, speed: faster };
}

const HALF_HOLE = HOLE_SIDE / 2;
const SMALL_RADIUS = radiusAt(SMALL);

/** How far a shrunk body's middle may be from the shaft's, along each axis. */
export const SHAFT_STRAY = HALF_HOLE - SMALL_RADIUS;

/**
 * How near the hole's middle, along each axis, a shrunk body hops in: with
 * half its width over the rim.
 */
const HOP_STRAY = HALF_HOLE + SMALL_RADIUS / 2;

/** Whether a shrunk body at `at` has walked onto the hole in `quarter`. */
export const onHole = (at: InRoom, quarter: Quarter): boolean =>
  fromHole(at, quarter) < HOP_STRAY;

const confine = (value: number, middle: number): number =>
  Math.min(middle + SHAFT_STRAY, Math.max(middle - SHAFT_STRAY, value));

/** The spot in the shaft of `quarter` nearest `at`, where a hop from it lands. */
export function intoShaft(at: InRoom, quarter: Quarter): InRoom {
  const middle = holeMiddle(quarter);
  return { u: confine(at.u, middle.u), v: confine(at.v, middle.v) };
}

/** Where a hop from `from` into the shaft at `to` is, `t` seconds in. */
export function hopAt(from: InRoom, to: InRoom, t: number): InRoom {
  const k = rise(t, 0, HOP_TIME);
  return {
    u: from.u + (to.u - from.u) * k,
    v: from.v + (to.v - from.v) * k,
  };
}

/** Seconds the knees take to give and straighten after a landing. */
export const LANDING_TIME = 0.5;

/** How much of its eye height a landing takes off at its deepest. */
const DIP = 0.3;

/**
 * The share of its height the eye is down by `t` seconds after a landing:
 * down fast, up slowly, 0 at both ends.
 */
export const dipAt = (t: number): number =>
  DIP * Math.sin(Math.PI * Math.min(1, Math.max(0, t / LANDING_TIME)) ** 0.6);

/** `pose` standing on the floor below, straight under where it stood, as a body of that floor. */
const below = (pose: Pose): Pose => ({
  ...descend(pose),
  scale: 1,
  eyeAbove: EYE_HEIGHT,
});

/** `player` coming off an edge, or out of a hole, its feet so high and going down so fast. */
export const droppingFrom = (
  player: Player,
  feet: number,
  speed: number,
): Player => ({
  ...player,
  act: { act: 'dropping', actFor: 0, feet, speed },
  cues: NO_CUES,
});

/** A body off an edge, `dt` seconds on: it goes on the way it is walked, and lands on what is under it. */
export function drop(
  player: Acting<'dropping'>,
  input: Input,
  dt: number,
  walls: Ways,
): Player {
  const { act } = player;
  const down = dropped(act, dt, player.pose.scale);
  const pose = step(player.pose, input, dt, walls, down.feet);
  const ground = groundAt(walls, pose);
  if (down.feet > ground) {
    return {
      ...player,
      pose,
      act: { ...act, ...down, actFor: act.actFor + dt },
      cues: NO_CUES,
    };
  }
  return {
    ...player,
    pose: { ...pose, eyeAbove: EYE_HEIGHT * pose.scale + ground },
    act: { act: 'landing', actFor: 0 },
    strode: 0,
    cues: [{ cue: 'landing', ...pick(down, 'speed') }],
  };
}

/** A body hopping into its room's hole, `dt` seconds on, until it is down on the floor below. */
export function fall(
  player: Acting<'falling'>,
  input: Input,
  dt: number,
  walls: Ways,
): Player {
  const { pose, act } = player;
  const t = act.actFor + dt;
  const turned = step(pose, noWalk(input), dt, walls);
  if (t >= landAt(act.over)) {
    const speed = landSpeed(act.over) / SMALL;
    const landed: Player = {
      ...standingAt(below({ ...turned, ...act.to })),
      ...pick(player, 'match'),
      act: { act: 'landing', actFor: 0 },
      cues: [
        { cue: 'landing', speed },
        { cue: 'say', moment: 'landing' },
      ],
    };
    // Where a track runs under the hole, the floor below is not there yet.
    return groundAt(walls, landed.pose) < -STEP_DOWN
      ? droppingFrom(landed, 0, speed)
      : landed;
  }
  return {
    ...player,
    pose: {
      ...turned,
      ...hopAt(act.from, act.to, t),
      eyeAbove: feetAt(t, act.over) + EYE_HEIGHT * pose.scale,
    },
    act: { ...act, actFor: t },
    cues: NO_CUES,
  };
}
