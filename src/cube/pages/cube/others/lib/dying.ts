import { pick } from '@/kernel/shared/lib/collections';
import type { Seeded } from '@/kernel/shared/typings';

import { lerp, ramp, smooth } from '@/scene/shared/lib/ease';
import type { Scaling } from '@/scene/shared/lib/plane';

import type { Death, Location } from '@/cube/shared/backend-protocol';
import { RUN_SPEED } from '@/cube/shared/lib/body';
import type { AtEpoch } from '@/cube/shared/lib/clock';
import { shortTurn, yawBetween } from '@/cube/shared/lib/turn';
import type { Altered } from '@/cube/entities/ledger';
import {
  groundAt,
  type InRoom,
  isPast,
  offTo,
  type Pose,
  type Posed,
  type Room,
  roomAt,
  roomKey,
  type Spotted,
} from '@/cube/entities/world';
import { IDLING, type Someone } from '@/cube/features/happenings';
import { plantedWalls } from '@/cube/features/player';

import { type Caught, seedOf } from './visitors';

/** The end of the scene of a death, in seconds from when the mouth is at the eye. */
export const DYING = {
  /** The eye is down it, and sees nothing. */
  dark: 0.3,
  /** The dark lasts till here at least. */
  over: 2.1,
} as const;

/** How near the being comes, in room sides, and where it is held for who asks for stillness. */
const NEAR = { there: 0.18, held: 0.205 } as const;

/**
 * What the seconds till the mouth is at the eye are made of: the room sides a
 * second the being closes at, as fast as it was coming; what the opening of
 * the jaws takes; and what turning the eye right round adds, the face being
 * nothing to one who has not seen it.
 */
const CLOSES = { sidesPerSecond: 1.6, jaws: 0.12, aboutTurn: 0.25 } as const;

/** Seconds the face is before the eye of who asks for stillness. */
const HELD = 0.5;

/** The share of the being's coming in which the eye is turned on it. */
const TURNED = 0.6;

/** Bends its coming, so that it gathers speed to the last. */
const GATHERS = 1.3;

/** How far on into the mouth the eye goes, in room sides. */
const SWALLOWED = 0.011;

/**
 * The room in front of the eye a being nobody saw come needs, the most it
 * comes from, and how close to a wall it goes.
 */
const CLEARANCE = { ahead: 0.32, farthest: 0.8, wall: 0.08 } as const;

/** Directions tried round the eye for one with that room. */
const WAYS = 24;

/** How high the face is that the eye is turned on, in room sides of the being's own size. */
const FACE = 0.345;

/** The footfalls a second its last steps are run at. */
const BEAT = 5;

const TURN = 2 * Math.PI;

/** What a death is staged with: the eye it is seen by, and when it starts. */
type Staging = Posed &
  AtEpoch & {
    /** The room sides a second, east and south, the body was going at. */
    pace: readonly [number, number];
    /** The being, null for one that nobody saw come. */
    by: Caught | null;
    /** Whether the gaze is cut to the face and driven nowhere. */
    still: boolean;
  };

/** A death staged: whatever its scene is read off at any moment. */
export type DeathScene = Staging &
  Scaling &
  Seeded & {
    /** The seconds in which the mouth is at the eye. */
    contact: number;
    /** The way the being is from the eye all along, and how far at first. */
    comesFrom: number;
    outset: number;
    /** How far the body slides on before it is had, its stride broken off. */
    slides: readonly [number, number];
  };

/** Where the being of a death stood. */
export const killerOf = ({ by: { room, ...at } }: Death) => ({
  ...roomAt(room),
  ...at,
});

/**
 * `world` with no mannequin in `room`, where a death is played: the killer may
 * have walked home to it since, and would be seen there beside itself.
 */
export const clearedFor = (world: Altered, room: Room): Altered => ({
  ...world,
  mannequins: new Map(world.mannequins).set(roomKey(room), null),
});

/** The eye of whoever stands at `at`, looking level the way they face. */
export const eyeOf = ({ room, ...at }: Location): Pose => ({
  ...roomAt(room),
  ...pick(at, 'u', 'v', 'yaw', 'eyeAbove', 'scale'),
  elevation: 0,
});

/** `eye` where it still is a step from the place of `death`, else where the world saw it die. */
export function dyingEye(death: Death, eye: Pose): Pose {
  const died = eyeOf(death.pose);
  const isThere =
    eye.n === died.n &&
    Math.hypot(...offTo(died, eye)) < 1 &&
    eye.eyeAbove > groundAt(plantedWalls, eye);
  return isThere ? eye : died;
}

const isWithin = (at: number): boolean =>
  at >= CLEARANCE.wall && at <= 1 - CLEARANCE.wall;

/** Whether `at`, a point of the room of `eye`, is clear of any wall that slants there, on the eye's side of it. */
const isShortOfSlants = (eye: Spotted, at: InRoom): boolean =>
  plantedWalls.slants
    .cutsOf(eye)
    .every(
      ({ corner }) =>
        !isPast(eye, corner) && !isPast(at, corner, CLEARANCE.wall),
    );

/** Whether a body `far` from `eye` along `way` is within the walls. */
function isStandable(eye: Spotted, way: number, far: number): boolean {
  const at = {
    u: eye.u + far * Math.cos(way),
    v: eye.v + far * Math.sin(way),
  };
  return isWithin(at.u) && isWithin(at.v) && isShortOfSlants(eye, at);
}

/** The way from `eye` nearest to `yaw` that has room for a body within the walls. */
function clearWay(eye: Spotted, yaw: number): number {
  for (let step = 0; step <= WAYS / 2; step += 1) {
    for (const side of [1, -1]) {
      const way = yaw + (side * step * TURN) / WAYS;
      if (isStandable(eye, way, CLEARANCE.ahead)) return way;
    }
  }
  return yaw;
}

/** How far off along `way` a being can come at `eye` from. */
function clearFor(eye: Spotted, way: number): number {
  const { ahead, farthest } = CLEARANCE;
  let far: number = ahead;
  while (far < farthest && isStandable(eye, way, far + 0.04)) far += 0.04;
  return far;
}

/** `at`, whose `u` and `v` may lie past its room's walls, in the room it is in. */
function rebased({ n, x, y, u, v }: Spotted): Spotted {
  const [east, south] = [Math.floor(u), Math.floor(v)];
  return {
    n,
    x: x + BigInt(east),
    y: y + BigInt(south),
    u: u - east,
    v: v - south,
  };
}

/**
 * The scene of `death`. It is one motion whoever saw the being come: from
 * where it was drawn, straight at the eye and never back, the eye turned on it
 * meanwhile and the body carried on by its own stride.
 */
export function stagedDeath(death: Death, staging: Staging): DeathScene {
  const { pose: eye, pace, by, still } = staging;
  const { scale } = death.by;
  const [du, dv] = offTo(eye, by ?? killerOf(death));
  const came = Math.atan2(dv, du);
  const comesFrom = by === null ? clearWay(eye, came) : came;
  const outset = by === null ? clearFor(eye, comesFrom) : Math.hypot(du, dv);
  const about = Math.abs(shortTurn(comesFrom - eye.yaw)) / Math.PI;
  const { sidesPerSecond, jaws, aboutTurn } = CLOSES;
  const contact = still
    ? HELD
    : jaws +
      Math.max(0, outset - NEAR.there) / sidesPerSecond +
      about * aboutTurn;
  /** Along one axis: half of what the stride would cover, unless a wall is there. */
  const slide = (at: number, speed: number): number => {
    const on = still ? 0 : (speed * contact) / 2;
    return isWithin(at + on) ? on : 0;
  };
  const slides = [slide(eye.u, pace[0]), slide(eye.v, pace[1])] as const;
  const slidTo = { u: eye.u + slides[0], v: eye.v + slides[1] };
  return {
    ...staging,
    contact,
    comesFrom,
    outset,
    slides: isShortOfSlants(eye, slidTo) ? slides : [0, 0],
    scale,
    // Whoever comes back to a death never saw whose it was.
    seed: by?.seed ?? seedOf(`death/${String(death.at)}`),
  };
}

/** How far off the being of `scene` is `t` seconds in. */
function nearnessAt({ outset, contact, still }: DeathScene, t: number): number {
  if (still) return t < 0 ? outset : NEAR.held;
  const there = Math.min(outset, NEAR.there);
  return lerp(outset, there, ramp(t, 0, contact) ** GATHERS);
}

/** The being of `scene` before its eye at `pose`, `near` it, `t` seconds in. */
function killerAt(
  { by, comesFrom, scale, seed, epochMs: began, still }: DeathScene,
  { eyeAbove, ...pose }: Pose,
  near: number,
  share: number,
  t: number,
): Someone {
  const { u, v, ...room } = rebased({
    ...pose,
    u: pose.u + near * Math.cos(comesFrom),
    v: pose.v + near * Math.sin(comesFrom),
  });
  const [east, south] = offTo({ ...room, u, v }, pose);
  const facing = comesFrom + Math.PI;
  const steps = (by?.going.footfalls ?? 0) + BEAT * t;
  return {
    room,
    feet: [u, groundAt(plantedWalls, { ...room, u, v }), v],
    yaw: by === null ? facing : yawBetween(by.yaw, facing, share),
    scale,
    going: still || t < 0 ? IDLING : { footfalls: steps, swiftness: RUN_SPEED },
    // One nobody saw come stands there till it does.
    being:
      t < 0
        ? { state: 'hunting', since: began, seed }
        : {
            state: 'lunging',
            seed,
            since: by === null && !still ? began : (by?.since ?? began - 1000),
          },
    watches: [u + east, eyeAbove, v + south],
  };
}

/**
 * `scene` `t` seconds in, below zero before the being stirs: where the eye is,
 * and the being before it.
 */
export function dyingAt(
  scene: DeathScene,
  t: number,
): Posed & AtEpoch & { killer: Someone } {
  const {
    pose: eye,
    epochMs,
    contact,
    comesFrom,
    slides,
    scale,
    still,
  } = scene;
  const { u, v, eyeAbove, yaw, elevation } = eye;
  const near = nearnessAt(scene, t);
  const share = still ? Number(t >= 0) : smooth(ramp(t, 0, TURNED * contact));
  const taken = still ? 0 : ramp(near, NEAR.held, NEAR.there);
  const into = still ? 0 : SWALLOWED * ramp(t, contact, contact + DYING.dark);
  const slid = 1 - (1 - ramp(t, 0, contact)) ** 2;
  const shivers = still ? 0 : 0.006 * share * (1 - taken);
  // Off the eye before it goes into the mouth, which the being does not back away from.
  const stood = { ...eye, u: u + slid * slides[0], v: v + slid * slides[1] };
  const killer = killerAt(scene, stood, near, share, t);
  const face = killer.feet[1] + FACE * scale;
  const raised = Math.atan2(face - eyeAbove, near) * (1 - taken);
  const pose = {
    ...eye,
    u: stood.u + into * Math.cos(comesFrom),
    v: stood.v + into * Math.sin(comesFrom),
    yaw: yawBetween(yaw, comesFrom, share) + shivers * Math.sin(43 * t),
    elevation: lerp(elevation, raised, share) + shivers * Math.sin(31 * t),
  };
  return {
    pose,
    killer,
    epochMs: epochMs + 1000 * t,
  };
}
