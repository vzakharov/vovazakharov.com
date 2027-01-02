import type { Seeded, WithId } from '@/kernel/shared/typings';

import { clamp, clamp01, lerp, ramp } from '@/scene/shared/lib/ease';
import { mixing } from '@/scene/shared/lib/mixing';

import {
  type Badged,
  type Being,
  FIRST_AUDIBLE_FLOOR,
  FIRST_SHARED_FLOOR,
  type Location,
  type Presence,
  type Worn,
} from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT, RUN_SPEED, WALK_SPEED } from '@/cube/shared/lib/body';
import { yawBetween } from '@/cube/shared/lib/turn';
import { themeOf } from '@/cube/entities/theme';
import {
  type EyeRaised,
  type GroundPose,
  offTo,
  onItsFloor,
  plantedWord,
  type Pose,
  type Room,
  roomAt,
  roomKey,
  type Spotted,
  type Vec3,
} from '@/cube/entities/world';
import type {
  Afoot,
  Individual,
  Someone,
  Swift,
  WithBeing,
} from '@/cube/features/happenings';
import { plantedWalls, WALK_STRIDE } from '@/cube/features/player';
import type { Gaited, Living, SoundCue } from '@/cube/features/sound';

import { heardAt } from './earshot';
import { EARSHOT } from './watching';

/** Interpolate over one send interval. Steps and room changes go out immediately. */
export const MOVE_MS = 100;

/** The seed of all that is the own of the body told of as `id`: its voice, its burns. */
export const seedOf = (id: string): number => plantedWord(id);

export type Visitor = Room & Location;

/** Whoever is at `pose`, with the room it names. */
export const visitorAt = (pose: Location): Visitor => ({
  ...roomAt(pose.room),
  ...pose,
});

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
    seed: plantedWord(key),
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
 * it was and is, how it walked between, what it has on it, and, on a being,
 * what it is up to.
 */
export type Track = Worn & {
  from: Visitor;
  to: Visitor;
  receivedAt: number;
  walked: Walked;
  being: Individual | undefined;
};

/** What comes with a move: the footfall it made, counted, the being it is, and what it has on it. */
type Moving = WithBeing & Worn & { step?: Presence['step'] };

/** What a body has on it, and nothing else of it. */
const wornBy = ({ badge, struck }: Worn) =>
  ({ badge, struck }) satisfies Record<keyof Worn, unknown>;

const visitorBetween = mixing(['u', 'v', 'eyeAbove', 'scale'], lerp);

function between({ from, to, receivedAt }: Track, now: number): Visitor {
  const share = clamp01((now - receivedAt) / MOVE_MS);
  if (share === 1) return to;
  return {
    ...visitorBetween(from, to, share),
    yaw: yawBetween(from.yaw, to.yaw, share),
  };
}

/** The footfalls a body has come to by `now`: what its legs show and an ear hears. */
const footfallsOf = ({ walked, receivedAt }: Track, now: number): number =>
  lerp(walked.started, walked.arrived, clamp01((now - receivedAt) / MOVE_MS));

/** A body somebody told the page of, at the place it is drawn at. */
export type Body = WithId & Gaited & Badged & Partial<Living> & { at: Visitor };

/** Everybody the page has word of, each where it is drawn. */
export function* standing(
  tracks: Iterable<readonly [id: string, track: Track]>,
  now: number,
): Generator<Body> {
  for (const [id, track] of tracks) {
    const { being, badge } = track;
    const body = { id, at: between(track, now), gait: footfallsOf(track, now) };
    yield being === undefined ? { ...body, badge } : { ...body, being };
  }
}

/** The players on floor `n` where they are drawn, for the map, which shows no being. */
export function* onFloor(tracks: Iterable<Track>, n: number, now: number) {
  for (const track of tracks) {
    const { to, being } = track;
    if (to.n === n && being === undefined) yield between(track, now);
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
  const took = clamp(now - receivedAt, MOVE_MS / 4, 2 * MOVE_MS);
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

/** Room sides past which a body is not drawn going, but there at once: a lunge covers half of it between two words of it. */
const LEAPS = 0.4;

/** Rebase a crossing into the destination room. Snap on portals and falls. */
export function moved(
  last: Track | undefined,
  to: Visitor,
  now: number,
  { being, step, ...worn }: Moving = {},
): Track {
  const snapped = (): Track => {
    // It keeps its pace, and no foot falls for the ground it skipped.
    const count = last === undefined ? 0 : footfallsOf(last, now);
    const swiftness = last?.walked.swiftness ?? 0;
    const walked = { started: count, arrived: count, swiftness };
    return { from: to, to, receivedAt: now, walked, being, ...worn };
  };
  if (last?.to.n !== to.n) return snapped();
  const prior = between(last, now);
  const u = Number(prior.x - to.x) + prior.u;
  const v = Number(prior.y - to.y) + prior.v;
  const distance = Math.hypot(u - to.u, v - to.v) / to.scale;
  if (distance > LEAPS) return snapped();
  return {
    from: { ...prior, u, v },
    to,
    receivedAt: now,
    walked: walking(last, distance, now, step),
    being,
    ...worn,
  };
}

/** Keeps in `tracks` the body a word of the world is about, now `at` where it says. */
export function keepTrack(
  tracks: Map<string, Track>,
  { id, step, being, ...told }: Presence,
  at: Visitor,
): void {
  const individual = being && { ...being, seed: seedOf(id) };
  tracks.set(
    id,
    moved(tracks.get(id), at, performance.now(), {
      ...wornBy(told),
      step,
      being: individual,
    }),
  );
}

/** Where a player is, whoever's eye it is. */
export type Whoever = Spotted & EyeRaised;

/** How far off a being keeps its eyes on a player, in room sides. */
const NOTICES = 4;

/** `whoever`'s eye in the frame of the room of `at`, on one floor with it. */
const pointIn = (at: Visitor, whoever: Whoever): Vec3 => {
  const [du, dv] = offTo(at, whoever);
  return [at.u + du, whoever.eyeAbove, at.v + dv];
};

/** Where the nearest of `players` to `at` is, in `at`'s room's frame. */
function nearestTo(at: Visitor, players: Iterable<Whoever>): Vec3 | null {
  let nearest: Vec3 | null = null;
  let least = NOTICES;
  for (const player of players) {
    if (player.n !== at.n) continue;
    const point = pointIn(at, player);
    const away = Math.hypot(point[0] - at.u, point[2] - at.v);
    if (away < least) {
      nearest = point;
      least = away;
    }
  }
  return nearest;
}

/** Everyone a being may look at, by presence id. */
export type Players = ReadonlyMap<string, Whoever>;

/**
 * Where `being` at `at` looks, in its room's frame: at the player it hunts,
 * however far and whoever is nearer, and at nobody where the page cannot
 * place them; one that hunts nobody here looks at the nearest.
 */
function watchedBy(
  at: Visitor,
  { prey }: Being,
  players: Players,
): Vec3 | null {
  if (prey === undefined) return nearestTo(at, players.values());
  const hunted = players.get(prey);
  return hunted?.n === at.n ? pointIn(at, hunted) : null;
}

/** `at` by the room whose floor the maze has it on, in a bought corner too: the one it is lit as standing in. */
function lit(at: Visitor): Visitor {
  const spot = onItsFloor(plantedWalls.slants, at);
  return { ...at, ...spot, room: roomKey(spot) };
}

/** The body `track` follows at `now`, its head on one of `players` if it is a being. */
export function bodyOn(
  track: Track,
  now: number,
  players: Players = new Map(),
): Someone {
  const pose = lit(between(track, now));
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
    ...wornBy(track),
    watches: being === undefined ? null : watchedBy(pose, being, players),
  };
}

/** A being as it was drawn when its victim's death took it over, `since` when it lunges, where it was seen to. */
export type Caught = GroundPose &
  Afoot &
  Partial<Seeded> & { since: number | null };

/** The being `track` follows as it is drawn at `now`, for whatever draws it from there. */
export function caught(track: Track, now: number): Caught {
  const { yaw, going, being } = bodyOn(track, now);
  const { n, x, y, u, v } = between(track, now);
  const since = being?.state === 'lunging' ? being.since : null;
  const { seed } = being ?? {};
  return { n, x, y, u, v, yaw, going, since, seed };
}
