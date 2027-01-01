import { themeOf } from '@/cube/entities/theme';
import {
  plantedWord,
  type Pose,
  type Room,
  roomKey,
  type Setting,
  type Vec3,
} from '@/cube/entities/world';
import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';
import { EYE_HEIGHT, plantedWalls } from '@/cube/features/player';
import type { HeardBeing, HeardShower, Reach } from '@/cube/features/sound';

import { reachOf } from './earshot';
import { type Body, seedOf } from './visitors';
import { around } from './watching';

/** How far up a body its voice is, as a share of its eye's height. */
const MOUTH = 0.95;

/** How the voice of a body `at` its place reaches an ear at `ear`. */
export const mouthReach = (ear: Pose, { at }: Body): Reach => {
  const up = at.eyeAbove - (1 - MOUTH) * EYE_HEIGHT * at.scale;
  return reachOf(plantedWalls, ear, { room: at, at: [at.u, up, at.v] });
};

/** The beings among `bodies`: where each is heard from, and doing what, by an ear at `ear`. */
export function beingsHeard(ear: Pose, bodies: readonly Body[]): HeardBeing[] {
  return bodies.flatMap((body) => {
    const { id, at, being, gait } = body;
    if (being === undefined) return [];
    const { footing } = themeOf(plantedWalls.dressOf(at)).sound;
    const from = mouthReach(ear, body);
    return [{ id, seed: seedOf(id), being, gait, footing, from }];
  });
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
  const look = (at: Room, now: number): void => {
    const near = new Map<string, Room>();
    around(near, at, SHOWERS_WITHIN);
    running = [...near.values()].flatMap((room) => {
      const shower = showerIn(settingAt(room), room.n, now);
      return shower === null ? [] : [{ room, ...shower }];
    });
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
        seed: plantedWord(`shower/${roomKey(room)}`),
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
