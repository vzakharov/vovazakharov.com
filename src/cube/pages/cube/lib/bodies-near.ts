import type { WithId } from '@/kernel/shared/typings';

import { pathHash } from '@/dice/shared/roll';

import { themeOf } from '@/cube/entities/theme';
import {
  isRoom,
  planted,
  type Pose,
  type Room,
  roomKey,
  type Setting,
  type Vec3,
} from '@/cube/entities/world';
import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';
import { EYE_HEIGHT, plantedWalls, WALK_STRIDE } from '@/cube/features/player';
import type {
  Gaited,
  HeardBeing,
  HeardShower,
  Living,
} from '@/cube/features/sound';

import { reachOf } from './earshot';
import type { Visitor } from './visitors';

/** A body somebody told the page of, at the place it is drawn at. */
export type Body = WithId & Partial<Living> & { at: Visitor };

/** A body that is a being, and the footfalls its gait has come to. */
type Walking = Body & Living & Gaited;

const word = pathHash(planted.seed);

/** How far up a body its voice is, as a share of its eye's height. */
const MOUTH = 0.95;

/** Where `body` is heard from, and doing what, by an ear at `ear`. */
export function beingHeard(
  ear: Pose,
  { id, at, being, gait }: Walking,
): HeardBeing {
  const { footing } = themeOf(at.n).sound;
  const up = at.eyeAbove - (1 - MOUTH) * EYE_HEIGHT * at.scale;
  return {
    id,
    seed: word(id),
    being,
    gait,
    footing,
    from: reachOf(plantedWalls, ear, { room: at, at: [at.u, up, at.v] }),
  };
}

/** Room sides past which a step covered in one frame is a portal or a fall. */
const LEAP = 0.5;

/**
 * Counts each being's footfalls by the distance it covers, for as long as it
 * is among the bodies counted.
 */
export function gaits(): (bodies: Iterable<Body>) => Walking[] {
  let last = new Map<string, Walking>();
  return (bodies) => {
    const walking: Walking[] = [];
    for (const { id, at, being } of bodies) {
      if (being === undefined) continue;
      const before = last.get(id);
      let gait = before?.gait ?? 0;
      if (before?.at.n === at.n) {
        const went = Math.hypot(
          Number(at.x - before.at.x) + at.u - before.at.u,
          Number(at.y - before.at.y) + at.v - before.at.v,
        );
        if (went < LEAP) gait += went / (WALK_STRIDE * at.scale);
      }
      walking.push({ id, at, being, gait });
    }
    last = new Map(walking.map((body) => [body.id, body]));
    return walking;
  };
}

/** Rooms each way a shower is looked for in: as far as one is heard. */
const SHOWERS_WITHIN = 5;

/** How high over its foot a shower's water is heard, in room sides. */
const SPLASHES_AT = 0.05;

/** How near a shower's foot, in room sides, a body stands under it. */
const UNDER = 0.12;

/** The showers running about `ear` at `now`, in seconds since the epoch. */
export type ShowersNear = (
  ear: Pose,
  bodies: Iterable<Room & { u: number; v: number }>,
  now: number,
) => HeardShower[];

/**
 * Finds the showers by `settingAt`, a room as it stands. Rooms are gone
 * through once a second, seen or not: a shower is heard before it is seen.
 */
export function showersNear(settingAt: (room: Room) => Setting): ShowersNear {
  let looked = '';
  let running: Array<{ room: Room; foot: Vec3; until: number }> = [];
  const look = ({ n, x, y }: Room, now: number): void => {
    running = [];
    for (let dx = -SHOWERS_WITHIN; dx <= SHOWERS_WITHIN; dx += 1) {
      for (let dy = -SHOWERS_WITHIN; dy <= SHOWERS_WITHIN; dy += 1) {
        const room = { n, x: x + BigInt(dx), y: y + BigInt(dy) };
        if (!isRoom(n, room.x, room.y)) continue;
        const shower = showerIn(settingAt(room), n, now);
        if (shower !== null) running.push({ room, ...shower });
      }
    }
  };
  return (ear, bodies, now) => {
    if (ear.n !== SHOWER_FLOOR) return [];
    const key = `${roomKey(ear)}/${String(Math.floor(now))}`;
    if (key !== looked) {
      looked = key;
      look(ear, now);
    }
    const standing = [ear, ...bodies];
    return running
      .filter(({ until }) => now < until)
      .map(({ room, foot: [u, up, v] }) => ({
        id: roomKey(room),
        seed: word(`shower/${roomKey(room)}`),
        from: reachOf(plantedWalls, ear, {
          room,
          at: [u, up + SPLASHES_AT, v],
        }),
        taken: standing.some(
          (body) =>
            roomKey(body) === roomKey(room) &&
            Math.hypot(body.u - u, body.v - v) < UNDER,
        ),
      }));
  };
}
