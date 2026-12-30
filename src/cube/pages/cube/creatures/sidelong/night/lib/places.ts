import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import {
  type InRoom,
  type Setting,
  WALL_HALF,
  type WallMounted,
} from '@/cube/entities/world';
import { fittedIn } from '@/cube/features/decor';

import { type Elbowed, facingYaw, spotBy } from '../../../roam';
import type { Doing } from '../../acts';
import { baredIn, type Face, type Perch, WALLS } from '../../surfaces';

const { PI } = Math;

/** Rolls of `[0, 1)` for finding a place by, by how many are told before each. */
export type Chance = (nth: number) => number;

/** How far from what it does something to it stands, in room sides: far enough to bend down to it. */
const STANDS_OFF = { basin: 0.09, door: 0.165, mop: 0.165 } as const;

/** The least room there is about any place it does something in, and what it wants to lie back along a wall, or to have to itself. */
const ROOM = { least: 0.055, lying: 0.06, own: 0.105 } as const;

/** How far to its side its top comes as it leans before a mirror, or lies back along a wall. */
const LEANS_OVER = [0.06, 0.12, 0.18, 0.22] as const;

/** Tries at a place before it does something else. */
const TRIES = 20;

/** How high up a wall it stands, by a chance, in room sides. */
const upBy = (chance: number): number => 0.26 + 0.06 * chance;

const over = ({ u, v }: InRoom, yaw: number, far: number): InRoom => ({
  u: u + Math.cos(yaw) * far,
  v: v + Math.sin(yaw) * far,
});

/** Whether it may be at a place of a face with so much room on every side, and lean `towards` a yaw from there. */
function hasRoom(
  setting: Setting,
  face: Face,
  at: InRoom,
  { elbows }: Elbowed,
  towards?: number,
): boolean {
  const floor = baredIn(setting).on(face);
  if (floor === null || floor.clearAt(at) < elbows) return false;
  return (
    towards === undefined ||
    LEANS_OVER.every(
      (far) => floor.clearAt(over(at, towards, far)) >= ROOM.lying,
    )
  );
}

/** Upright on a wall with nobody else's things on it. */
function onWall(setting: Setting, chance: Chance): Perch | null {
  for (let nth = 0; nth < TRIES; nth += 1) {
    const [which, along, high] = [0, 1, 2].map((at) => chance(3 * nth + at));
    const face = WALLS[Math.floor((which ?? 0) * WALLS.length)] ?? 'north';
    // A wall is told of from the ceiling down.
    const at = { u: along ?? 0, v: CEILING_HEIGHT - upBy(high ?? 0) };
    // It has its crown up there, and leans back the way it does not look.
    if (hasRoom(setting, face, at, { elbows: ROOM.lying }, PI)) {
      return { face, stands: { ...at, yaw: 0 } };
    }
  }
  return null;
}

/** Somewhere on the floor or the ceiling with nothing about it. */
function inTheOpen(
  setting: Setting,
  face: 'floor' | 'ceiling',
  chance: Chance,
): Perch | null {
  for (let nth = 0; nth < TRIES; nth += 1) {
    const [east, south, turn] = [0, 1, 2].map((at) => chance(3 * nth + at));
    const at = {
      u: 0.14 + 0.72 * (east ?? 0),
      v: 0.14 + 0.72 * (south ?? 0),
    };
    if (hasRoom(setting, face, at, { elbows: ROOM.own })) {
      return { face, stands: { ...at, yaw: 2 * PI * (turn ?? 0) } };
    }
  }
  return null;
}

/** Any of `items` by a chance, null where there is none. */
const anyOf = <T>(items: readonly T[], chance: number): T | null =>
  items[Math.floor(chance * items.length)] ?? null;

/** On the floor, its face to what is mounted there, leaning to its own left where that is asked for; null where there is no room to. */
function before(
  setting: Setting,
  mounted: WallMounted,
  standsOff: number,
  leans = false,
): Perch | null {
  const { at: stands } = spotBy(mounted, { standsOff, sidles: 0, veers: PI });
  const aside = leans ? stands.yaw + PI / 2 : undefined;
  return hasRoom(setting, 'floor', stands, { elbows: ROOM.least }, aside)
    ? { face: 'floor', stands }
    : null;
}

/** The doors of a room that have nobody in them, as they are from inside. */
const doorsIn = ({ doors }: Setting): WallMounted[] => {
  const { middle } = DOORWAY_CUT;
  const [near, far] = [WALL_HALF, 1 - WALL_HALF];
  const all: WallMounted[] = [
    { at: { u: far, v: middle }, facing: { u: -1, v: 0 } },
    { at: { u: middle, v: far }, facing: { u: 0, v: -1 } },
    { at: { u: near, v: middle }, facing: { u: 1, v: 0 } },
    { at: { u: middle, v: near }, facing: { u: 0, v: 1 } },
  ];
  return all.filter((_, side) => doors[side] === true);
};

/** Those of `found` there is room at. */
const roomy = (found: ReadonlyArray<Perch | null>): Perch[] =>
  found.filter((perch) => perch !== null);

/** Before a mirror with as much room to lean over in as there is before any. */
function atMirror(setting: Setting, chance: Chance): Perch | null {
  const basins = fittedIn(setting)?.basins ?? [];
  const perches = (leans: boolean): Perch[] =>
    roomy(
      basins.map((basin) =>
        before(setting, basin, basin.lip.offWall + STANDS_OFF.basin, leans),
      ),
    );
  const leaning = perches(true);
  return anyOf(leaning.length > 0 ? leaning : perches(false), chance(0));
}

/** Before a door that is shut: a stall's, or any there is. */
function atShutDoor(setting: Setting, chance: Chance): Perch | null {
  const stalls = fittedIn(setting)?.stalls ?? [];
  const shut = stalls.filter(({ angle }) => angle === 0);
  const doors = [...shut, ...doorsIn(setting)];
  return anyOf(
    roomy(doors.map((door) => before(setting, door, STANDS_OFF.door))),
    chance(0),
  );
}

type Placing = (setting: Setting, chance: Chance) => Perch | null;

/** Where it does what in a room, by its `chance`s; null where that has no place for it. */
export const PLACING: Readonly<Record<Doing, Placing>> = {
  gaze: onWall,
  tap: onWall,
  doze: onWall,
  drowse: (setting, chance) => inTheOpen(setting, 'ceiling', chance),
  knot: (setting, chance) =>
    inTheOpen(setting, chance(90) < 0.5 ? 'ceiling' : 'floor', chance),
  undo: (setting, chance) => inTheOpen(setting, 'floor', chance),
  mirror: atMirror,
  admire: atMirror,
  retie: atMirror,
  'shut-door': atShutDoor,
  mop: (setting) => {
    const mop = fittedIn(setting)?.mop ?? null;
    return mop && before(setting, mop, STANDS_OFF.mop);
  },
};

/** Which way whoever comes down before the stall it hangs in has its crown: back to the wall. */
export const landedBy = (mounted: WallMounted, standsOff: number): Perch => ({
  face: 'floor',
  stands: {
    ...spotBy(mounted, { standsOff, sidles: 0, veers: 0 }).at,
    yaw: facingYaw(mounted) - PI / 2,
  },
});
