import { clamp01 } from '@/scene/shared/lib/ease';

import { EYE_HEIGHT, RUN_SPEED, WALK_SPEED } from '@/cube/shared/lib/body';
import { positiveTurn } from '@/cube/shared/lib/turn';
import {
  type Gazing,
  groundAt,
  type LooseSheet,
  type LyingPen,
  type Pose,
  type ThingAt,
  type Vec3,
} from '@/cube/entities/world';

import { walk } from './body';
import type { Ways } from './door';

/** Room sides between a walk's footfalls: 75 cm on floor 1. */
export const WALK_STRIDE = 0.15;

/**
 * How many walking strides long the stride of `input`'s pace is: a run's is
 * longer by the two paces' ratio, so its footfalls come as often as a walk's.
 */
export const stridesIn = ({ running }: Input): number =>
  running ? RUN_SPEED / WALK_SPEED : 1;

export const MAX_PITCH = (89 * Math.PI) / 180;

/** Radians a second a held turn key turns the eye: 90°/s. */
export const TURN_RATE = Math.PI / 2;

/** Radians a second a held tilt key tilts the eye: 60°/s. */
export const TILT_RATE = Math.PI / 3;

/** What can be said to a question the body is asked. */
export type Said = 'yes' | 'no';

/** What came of a thing the hands asked of the world. */
export type Told = 'done' | 'refused';

/**
 * What becomes of the matchbox in the hands: the one of a room comes out, or
 * goes away where it is out already; an empty one of a room comes up for a
 * `view`, and gives its place back; whichever is out goes away; or the world
 * has denied its match. A box goes away with its match, back in it while that
 * is fresh and thrown once it burns.
 */
export type MatchOrder = { box: string } | { view: string } | 'away' | 'denied';

/** A sheet of paper there is one of. */
export type WithSheet = { sheet: LooseSheet };

/**
 * How a sheet is held open: its middle is `held` so far ahead, right and up of
 * the eyes, and its back is to them where it `isTurned`.
 */
export type Holding = { held: Vec3; isTurned: boolean };

/** A sheet of the player's own, held open. */
export type Spread = WithSheet & Holding;

/** The sheet to be held open for as long as it is given, null for none. */
export type WithSpread = { spread: Spread | null };

/** What is to become of the player's sheet of paper: `pin` is where the one held open is to hang, given once. */
export type Papered = WithSpread & { pin: ThingAt | null };

/** The part of a frame's `Input` a finger can give as well as the keys. */
export type Touched = {
  walk: number;
  strafe: number;
  yawBy: number;
  elevationBy: number;
  running: boolean;
  use: boolean;
};

/** The world's answer to what the hands ask of it, null while it has none. */
export type WithTold = { told: Told | null };

/**
 * What a frame tells the hands: the world's answer, and a pen of the player's own
 * to bring up for a look, given once, null for none.
 */
export type HandsTold = WithTold & { penSeen: LyingPen | null };

/**
 * What the page has for a frame: what it tells the hands; `match`, what becomes
 * of the matchbox in them, null while nothing is said; how many matches are
 * `left` in that box, null where nobody says; and its `successor`, the box to
 * come up in its place once it is empty, null where there is none.
 */
export type Answered = HandsTold & {
  match: MatchOrder | null;
  left: number | null;
  successor: string | null;
};

/**
 * One frame's controls. `walk` (forward), `strafe` (rightward), `turnKeys`
 * (rightward) and `tiltKeys` (upward) are in `[-1, 1]` — keys give -1, 0 or
 * 1, a diagonal is normalized to the body's pace, and the turn and tilt go at
 * their rates over the frame; `yawBy` and `elevationBy` are radians to add to
 * the pose's this frame, whatever its length; `running` quickens the body's
 * walk to a run, indoors and out; `use` is whether what is in reach — a pill,
 * a sign — was asked for since the last frame, `fire` whether what is in the
 * hands was set off since then, `view` whether its box was to be looked at,
 * `answer` what was said to a question, `slot` the matchbox asked for by its
 * key, from 1, and `goTo` the floor asked for by its number, each null when
 * none was. `isLowered` is whether a matchbox in the hands is to be out of the
 * way of what the page shows over the walk.
 */
export type Input = Touched &
  Answered &
  Papered & {
    turnKeys: number;
    tiltKeys: number;
    fire: boolean;
    view: boolean;
    answer: Said | null;
    slot: number | null;
    goTo: number | null;
    isLowered: boolean;
  };

/** A frame of no controls at all. */
export const STILL: Input = {
  walk: 0,
  strafe: 0,
  turnKeys: 0,
  tiltKeys: 0,
  yawBy: 0,
  elevationBy: 0,
  running: false,
  use: false,
  fire: false,
  view: false,
  answer: null,
  slot: null,
  goTo: null,
  isLowered: false,
  spread: null,
  pin: null,
  told: null,
  match: null,
  left: null,
  successor: null,
  penSeen: null,
};

const clamp = (value: number, bound: number): number =>
  Math.min(bound, Math.max(-bound, value));

/** `gaze` after `dt` seconds of `input`'s turning and tilting. */
export function turned(gaze: Gazing, input: Input, dt: number): Gazing {
  if (!(dt >= 0) || !Number.isFinite(dt)) {
    throw new RangeError(`Not a frame time: ${dt}`);
  }
  return {
    yaw: positiveTurn(gaze.yaw + input.yawBy + input.turnKeys * TURN_RATE * dt),
    elevation: clamp(
      gaze.elevation + input.elevationBy + input.tiltKeys * TILT_RATE * dt,
      MAX_PITCH,
    ),
  };
}

/**
 * How far `input` carries a body looking along `yaw` in a frame it covers
 * `reach` in at its pace: east and south, a diagonal held to that pace.
 */
export function strideOf(
  input: Input,
  yaw: number,
  reach: number,
): readonly [east: number, south: number] {
  const stride = reach / Math.max(1, Math.hypot(input.walk, input.strafe));
  const forward = input.walk * stride;
  const right = input.strafe * stride;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return [forward * cos - right * sin, forward * sin + right * cos];
}

/** The share of its pace water up to its eyes takes from a body. */
const WADES = 0.5;

/**
<<<<<<< HEAD
 * `pose` after `dt` seconds of `input` among `walls`, standing on the ground
 * there, or with its `feet` so high off its floor where that is given: walking,
 * colliding and eye height go by its scale, turning does not.
=======
 * `pose` after `dt` seconds of `input` among `walls`, standing on its slab:
 * walking, colliding and eye height go by its scale, turning does not, and it
 * is slower the deeper it wades.
>>>>>>> origin/main
 */
export function step(
  pose: Pose,
  input: Input,
  dt: number,
  walls: Ways,
  feet?: number,
): Pose {
  const gaze = turned(pose, input, dt);
  const speed = input.running ? RUN_SPEED : WALK_SPEED;
<<<<<<< HEAD
  const [east, south] = strideOf(input, gaze.yaw, speed * pose.scale * dt);
  const moved = walk({ ...pose, ...gaze }, east, south, walls, feet);
  return {
    ...moved,
    eyeAbove: EYE_HEIGHT * pose.scale + (feet ?? groundAt(walls, moved)),
  };
=======
  const eyeAbove = EYE_HEIGHT * pose.scale;
  const wades = 1 - WADES * clamp01((walls.wading ?? 0) / eyeAbove);
  const reach = speed * wades * pose.scale * dt;
  const [east, south] = strideOf(input, gaze.yaw, reach);
  return walk({ ...pose, ...gaze, eyeAbove }, east, south, walls);
>>>>>>> origin/main
}
