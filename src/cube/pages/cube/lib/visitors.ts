import type { WithId } from '@/kernel/shared/typings';

import { clamp01, lerp, ramp } from '@/scene/shared/lib/ease';

import { pathHash } from '@/dice/shared/roll';

import {
  type Being,
  FIRST_AUDIBLE_FLOOR,
  FIRST_SHARED_FLOOR,
  type Location,
  type Presence,
} from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT, RUN_SPEED, WALK_SPEED } from '@/cube/shared/lib/body';
import { shortTurn } from '@/cube/shared/lib/turn';
import { themeOf } from '@/cube/entities/theme';
import {
  DEEPEST_FLOOR,
  type EyeRaised,
  isRoom,
  parent,
  planted,
  type Pose,
  type Room,
  roomKey,
  type Spotted,
  type Vec3,
} from '@/cube/entities/world';
import type { Someone, Swift } from '@/cube/features/happenings';
import { WALK_STRIDE } from '@/cube/features/player';
import type { Gaited, Living, SoundCue } from '@/cube/features/sound';

import { heardAt } from './earshot';

export type Rooms = ReadonlyMap<string, Room>;

/** Interpolate over one send interval. Steps and room changes go out immediately. */
export const MOVE_MS = 100;
const EARSHOT = 3;
const word = pathHash(planted.seed);

/** Include rooms behind walls. Exact distance is measured at each footfall. */
export function nearby({ n, x, y }: Room, seen: Rooms, beyond?: Rooms): Rooms {
  const rooms = new Map<string, Room>();
  if (n < FIRST_SHARED_FLOOR) return rooms;
  // A hole or portal can look back into a solo floor.
  for (const [key, room] of [...seen, ...(beyond ?? [])]) {
    if (room.n >= FIRST_SHARED_FLOOR) rooms.set(key, room);
  }
  around(rooms, { n, x, y }, EARSHOT);
  return rooms;
}

/** All rooms within reach of any point of a square of width `span`. */
function around(
  rooms: Map<string, Room>,
  { n, x, y }: Room,
  reach: number,
  span = 1,
): void {
  for (let dx = -reach; dx < span + reach; dx += 1) {
    for (let dy = -reach; dy < span + reach; dy += 1) {
      const room = { n, x: x + BigInt(dx), y: y + BigInt(dy) };
      if (isRoom(n, room.x, room.y)) rooms.set(roomKey(room), room);
    }
  }
}

/** Additional rooms heard through slabs. One room covers four on the floor below. */
export function throughSlabs(at: Room, watched: Rooms): Rooms {
  const rooms = new Map<string, Room>();
  if (at.n < FIRST_AUDIBLE_FLOOR) return rooms;
  if (at.n > FIRST_AUDIBLE_FLOOR) {
    around(rooms, parent(at), Math.ceil(EARSHOT / 2));
  }
  if (at.n < DEEPEST_FLOOR) {
    around(rooms, { n: at.n + 1, x: 2n * at.x, y: 2n * at.y }, EARSHOT * 2, 2);
  }
  // A room in sight already sends every step with its normal movements.
  for (const key of watched.keys()) rooms.delete(key);
  return rooms;
}

export type Visitor = Room & Location;

export function footfall(
  ear: Pose,
  source: Visitor,
  strength: number,
  key: string,
): SoundCue | null {
  const { n, u, v, scale } = source;
  const across = n !== ear.n;
  if (
    Math.min(n, ear.n) < FIRST_AUDIBLE_FLOOR ||
    Math.abs(n - ear.n) > 1 ||
    (!across && ear.n < FIRST_SHARED_FLOOR)
  )
    return null;
  const {
    from,
    sideThere: side,
    sidesOff,
    position,
  } = heardAt(ear, {
    room: source,
    at: [u, 0, v],
  });
  const distance = across ? sidesOff : from.roomsAway;
  if (distance >= EARSHOT) return null;
  const { footing } = themeOf(n).sound;
  return {
    kind: 'footfall',
    strength,
    footing,
    scale: scale * side,
    seed: word(key),
    from: { ...from, roomsAway: distance },
    loud: across ? 0.32 : 0.55,
    spatial: {
      position,
      muffled: across,
    },
  };
}

/** How a body gets about, over one interval: its steps so far and its pace. */
type Walked = Swift & { started: number; arrived: number };

/**
 * What is known of another body in the rooms, a player's or a being's: where
 * it was and is, how it walked between, and, on a being, what it is up to.
 */
export type Track = {
  from: Visitor;
  to: Visitor;
  receivedAt: number;
  walked: Walked;
  being: Being | undefined;
};

/** What comes with a move: the footfall it made, counted, and the being it is. */
type Moving = { being?: Presence['being']; step?: Presence['step'] };

function between({ from, to, receivedAt }: Track, now: number): Visitor {
  const share = clamp01((now - receivedAt) / MOVE_MS);
  if (share === 1) return to;
  return {
    ...to,
    u: lerp(from.u, to.u, share),
    v: lerp(from.v, to.v, share),
    yaw: from.yaw + share * shortTurn(to.yaw - from.yaw),
    eyeAbove: lerp(from.eyeAbove, to.eyeAbove, share),
    scale: lerp(from.scale, to.scale, share),
  };
}

/** The footfalls a body has come to by `now`: what its legs show and an ear hears. */
const footfallsOf = ({ walked, receivedAt }: Track, now: number): number =>
  lerp(walked.started, walked.arrived, clamp01((now - receivedAt) / MOVE_MS));

/** A body somebody told the page of, at the place it is drawn at. */
export type Body = WithId & Gaited & Partial<Living> & { at: Visitor };

/** Everybody the page has word of, each where it is drawn. */
export function* standing(
  tracks: Iterable<readonly [id: string, track: Track]>,
  now: number,
): Generator<Body> {
  for (const [id, track] of tracks) {
    const { being } = track;
    const at = between(track, now);
    const gait = footfallsOf(track, now);
    yield being === undefined ? { id, at, gait } : { id, at, gait, being };
  }
}

/** Map markers follow the same interpolation as the mannequins. */
export function* onFloor(tracks: Iterable<Track>, n: number, now: number) {
  for (const track of tracks) {
    if (track.to.n === n) yield between(track, now);
  }
}

/** Room sides a body at `speed` covers from one footfall to the next, as a player's own does. */
const strideAt = (speed: number): number =>
  WALK_STRIDE * Math.max(1, speed / WALK_SPEED);

/** How long a pace takes to be believed, in milliseconds. */
const SETTLES_MS = 150;

/** `last` a move of `distance` later: the ground covered is what its legs go by. */
function walking(
  last: Track,
  distance: number,
  now: number,
  step: Moving['step'],
): Walked {
  const { walked, receivedAt } = last;
  // After a rest the time since the last move says nothing of the pace.
  const took = Math.min(2 * MOVE_MS, Math.max(MOVE_MS / 4, now - receivedAt));
  const pace = Math.min(RUN_SPEED, (1000 * distance) / took);
  const speed = lerp(walked.swiftness, pace, 1 - Math.exp(-took / SETTLES_MS));
  const before = footfallsOf(last, now);
  const after = before + distance / strideAt(speed);
  // A counted footfall lands the same foot for everyone who sees it.
  const early = step === undefined ? 0 : step.count - after;
  return {
    started: before,
    arrived: after + early - 2 * Math.round(early / 2),
    swiftness: speed,
  };
}

/** Rebase a crossing into the destination room. Snap on portals and falls. */
export function moved(
  last: Track | undefined,
  to: Visitor,
  now: number,
  { being, step }: Moving = {},
): Track {
  const snapped = (): Track => {
    // It keeps its pace, and no foot falls for the ground it skipped.
    const count = last === undefined ? 0 : footfallsOf(last, now);
    const swiftness = last?.walked.swiftness ?? 0;
    const walked = { started: count, arrived: count, swiftness };
    return { from: to, to, receivedAt: now, walked, being };
  };
  if (last?.to.n !== to.n) return snapped();
  const prior = between(last, now);
  const u = Number(prior.x - to.x) + prior.u;
  const v = Number(prior.y - to.y) + prior.v;
  const distance = Math.hypot(u - to.u, v - to.v) / to.scale;
  if (distance > 0.25) return snapped();
  return {
    from: { ...prior, u, v },
    to,
    receivedAt: now,
    walked: walking(last, distance, now, step),
    being,
  };
}

/** Where a player is, whoever's eye it is. */
export type Whoever = Spotted & EyeRaised;

/** How far off a being keeps its eyes on a player, in room sides. */
const NOTICES = 4;

/** Where the nearest of `players` to `at` is, in `at`'s room's frame. */
function nearestTo(at: Visitor, players: Iterable<Whoever>): Vec3 | null {
  let nearest: Vec3 | null = null;
  let least = NOTICES;
  for (const { n, x, y, u, v, eyeAbove } of players) {
    if (n !== at.n) continue;
    const point: Vec3 = [Number(x - at.x) + u, eyeAbove, Number(y - at.y) + v];
    const away = Math.hypot(point[0] - at.u, point[2] - at.v);
    if (away < least) {
      nearest = point;
      least = away;
    }
  }
  return nearest;
}

/** The body `track` follows at `now`, its head on the nearest of `players` if it is a being. */
export function bodyOn(
  track: Track,
  now: number,
  players: Iterable<Whoever> = [],
): Someone {
  const pose = between(track, now);
  const { u, v, eyeAbove, scale, yaw } = pose;
  const { walked, being, receivedAt } = track;
  const elapsed = (now - receivedAt) / MOVE_MS;
  return {
    room: pose,
    feet: [u, eyeAbove - EYE_HEIGHT * scale, v],
    yaw,
    scale,
    going: {
      footfalls: footfallsOf(track, now),
      // A late move is not a halt until three have not come.
      swiftness: walked.swiftness * ramp(elapsed, 4, 1.5),
    },
    being,
    watches: being === undefined ? null : nearestTo(pose, players),
  };
}
