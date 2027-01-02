import { lerp } from '@/scene/shared/lib/ease';

import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import { nearestTurn, shortTurn } from '@/cube/shared/lib/turn';
import {
  groundAt,
  type InRoom,
  offTo,
  type Pose,
  underfootOf,
} from '@/cube/entities/world';

import { bearing, gazeAt, gazeBetween } from './arm';
import { closestOn, radiusAt, walk, WHOLLY_UNDER } from './body';
import { type Cue, NO_CUES } from './cue';
import type { Ways } from './door';
import { hump, rise } from './ease';
import type { Acting, Climbing, Player } from './player';
import type { Input } from './step';

/** Seconds a body walks into an edge it faces before its hands go to it. */
export const LEAN_TIME = 0.25;

/** How far off the gaze, in radians, the edge may be: 50°. */
const FACING = (50 * Math.PI) / 180;
/** How far past touching an edge a body's middle may still be, in its radii. */
const TOUCHING = 1.02;
/** How far over the edge it gets to its feet, in its radii. */
const PAST = 1.1;

// A climb in seconds: the hands come to the edge, the arms heave the body up
// and over it, and it gets off its knee.

/** When the hands are on the edge. */
const GRIPPED = 0.35;
/** When a body heaved up is as high as its arms have it. */
const HEAVED = 0.95;
/** When the edge is behind it. */
const OVER = 1.2;
/** When it stands. */
export const CLIMB_TIME = 1.6;

/** The height of the eye over the platform with a knee on it, in room sides. */
const KNEELING = 0.19;
/** How far the knees bend for the push, in room sides. */
const CROUCHED = 0.025;
/** How far the head tips to the side of the knee that goes up first, in radians. */
const TIPPED = 0.07;

/** The feet of a climb: pushing off, and one after the other on the platform. */
const FOOTFALLS = [
  { at: GRIPPED, strength: 0.4 },
  { at: 1, strength: 0.25 },
  { at: 1.35, strength: 0.35 },
] as const;

/**
 * The climb `input` asks of a body at `pose`: up over the edge it walks into and
 * faces, where that is over its feet and there is room to stand past it. None
 * for a shrunk body, which such an edge is a cliff to.
 */
export function climbAhead(
  pose: Pose,
  input: Input,
  walls: Ways,
): Climbing | null {
  if (
    pose.scale < 1 ||
    input.walk <= 0 ||
    -groundAt(walls, pose) < WHOLLY_UNDER
  )
    return null;
  const radius = radiusAt(pose.scale);
  const [near] = underfootOf(walls, pose)
    .ledges.map((ledge) => closestOn(ledge, pose))
    .map((edge) => ({ edge, ...bearing(pose, edge) }))
    .filter(
      ({ yaw, away }) =>
        away <= radius * TOUCHING &&
        Math.abs(shortTurn(yaw - pose.yaw)) <= FACING,
    )
    .toSorted((a, b) => a.away - b.away);
  if (near === undefined) return null;
  const { edge, yaw: climbsAt, away } = near;
  const far = away + radius * PAST;
  const toward: InRoom = {
    u: Math.cos(climbsAt) * far,
    v: Math.sin(climbsAt) * far,
  };
  const onto = walk(pose, toward.u, toward.v, walls, 0);
  const [u, v] = offTo(pose, onto);
  const isPast = (u * toward.u + v * toward.v) / far > away + radius / 2;
  return isPast && groundAt(walls, onto) === 0
    ? {
        act: 'climbing',
        under: pose,
        by: { u, v },
        edge,
        climbsAt: nearestTurn(pose.yaw, climbsAt),
      }
    : null;
}

/** How far along the hands of a climb are on their way to the edge `t` seconds in, null once they have let go of it. */
export const handsUpAt = (t: number): number | null =>
  t > OVER ? null : rise(t, 0, GRIPPED);

/** How far the eye of a climb from `from` is over its floor's level, `t` seconds in. */
const eyeAt = (from: number, t: number): number => {
  const pushed = hump(t, [0, GRIPPED, GRIPPED, GRIPPED + 0.25]);
  const heaved = lerp(from, KNEELING, rise(t, GRIPPED, HEAVED));
  return (
    lerp(heaved, EYE_HEIGHT, rise(t, HEAVED, CLIMB_TIME)) - CROUCHED * pushed
  );
};

/** Radians the head of a body `t` seconds into a climb is tipped clockwise about its gaze: over one knee, then the other. */
export const climbTipAt = (t: number): number =>
  TIPPED *
  (hump(t, [GRIPPED, 0.7, 0.75, 1.05]) -
    0.5 * hump(t, [0.95, 1.2, 1.25, CLIMB_TIME]));

/**
 * A body climbing, `dt` seconds on: nothing it is told moves it until it
 * stands. Its gaze goes to its hands and, once they have it up, back to the
 * height it rested at, the way it climbed.
 */
export function climbing(
  player: Acting<'climbing'>,
  dt: number,
  walls: Ways,
): Player {
  const { act } = player;
  const { under, by, edge, climbsAt, actFor } = act;
  const { elevation, eyeAbove } = under;
  const t = actFor + dt;
  const past = rise(t, GRIPPED, OVER);
  const moved = walk(under, by.u * past, by.v * past, walls, 0);
  const level = { yaw: climbsAt, elevation };
  const down = gazeBetween(
    under,
    gazeAt(under, [edge.u, 0, edge.v]),
    rise(t, 0, GRIPPED),
  );
  const pose: Pose = {
    ...moved,
    ...gazeBetween(down, level, rise(t, 0.6, CLIMB_TIME)),
    eyeAbove: eyeAt(eyeAbove, t),
  };
  const cues: readonly Cue[] = FOOTFALLS.filter(
    ({ at }) => actFor < at && t >= at,
  ).map(({ strength }) => ({ cue: 'step', strength }));
  return t >= CLIMB_TIME
    ? { ...player, pose, act: null, strode: 0, cues: NO_CUES }
    : { ...player, pose, act: { ...act, actFor: t }, cues };
}
