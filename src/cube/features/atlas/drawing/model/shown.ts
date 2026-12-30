import { pick } from '@/kernel/shared/lib/collections';
import type { Sized, WithKey } from '@/kernel/shared/typings';

import {
  type Cell,
  type DoorWall,
  type Half,
  HALVES,
  type Shut,
  type Sided,
  stepped,
  STEPS,
  wallAcross,
} from '@/cube/entities/world';

import {
  isShown,
  type Known,
  type MapView,
  placeOf,
  resized,
  sideKey,
  squareOf,
} from '../../chart';
import type { AcrossCorner, AslantAt } from './aslant';
import type { CutCorner, OnCanvas } from './lit-shape';

/** What the maze has at a side of a room: nothing, or what shuts it. */
export type Stands = Shut | 'portal' | 'nothing';

/** What stands at a side; undefined until the maze is laid there. */
export type StandsAt = (side: DoorWall) => Stands | undefined;

/** Whether each half of a wall is there: the one at its north or west end, and the other. */
export type Halves = readonly [boolean, boolean];
export const BOTH_HALVES: Halves = [true, true];

/** What the maze has on a floor, as far as it is laid: where it is not, all walls are straight and whole. */
export type Maze = {
  standsAt: StandsAt;
  halvesAt: (wall: DoorWall) => Halves;
  aslantAt: AslantAt;
};

/** How well a room is known, the better drawn over the worse. */
export const TROD = ['seen', 'walked'] as const;
export type Trod = (typeof TROD)[number];

/** How well what lies between two rooms is known: as the worse known of them. */
export const lesserOf = (one: Trod, other: Trod): Trod =>
  one === 'walked' ? other : one;

/** The rooms of a map that were stood in, or those only seen. */
export function* roomsOf(
  { rooms, walked }: Known,
  trod: Trod,
): Generator<Cell> {
  for (const [key, room] of rooms) {
    if (walked.has(key) === (trod === 'walked')) yield room;
  }
}

/**
 * The doors a map has opened, or its portals, as `as` asks. Asking the maze has
 * a side laid, so the first one not laid yet ends them: the rest wait their
 * turn, or a whole floor of them would be laid before what is ahead of whoever
 * walks on.
 */
export function* openedAs(
  { sides, opened }: Known,
  as: 'door' | 'portal',
  standsAt: StandsAt,
): Generator<DoorWall> {
  for (const key of opened) {
    const side = sides.get(key);
    if (side === undefined) continue;
    const stands = standsAt(side);
    if (stands === undefined) return;
    if (stands === as) yield side;
  }
}

/** What is on the `step` out of a room, and the key of the room beyond, `next`. */
type Onward = Sided & { next: string };

/** An edge of a room: the `side` along it, and the key of that. */
type Edge = Onward & WithKey & { side: DoorWall };

const edgesKept = new WeakMap<Cell, readonly Edge[]>();

/** The four edges of `room`, on floor `n`, worked out once while the map holds it, for a map is drawn every frame. */
function edgesOf(n: number, room: Cell): readonly Edge[] {
  const known = edgesKept.get(room);
  if (known !== undefined) return known;
  const here = { n, ...pick(room, 'x', 'y') };
  const made = STEPS.map((step) => {
    const side = wallAcross(here, step);
    const next = placeOf(stepped(here, step));
    return { step, side, key: sideKey(side), next };
  });
  edgesKept.set(room, made);
  return made;
}

/** What a map draws at a side looked at: what stands there, a door told apart once opened, and a portal only then. */
export type Drawn = Exclude<Stands, 'nothing'> | 'opened';

/** Whether one can pass at a side, as far as a map can tell, or nobody has looked yet; and what it draws there, null for nothing. */
type Looked = {
  passing: 'open' | 'shut' | 'unlooked';
  drawn: Drawn | null;
};

/** What a map shows of an edge of a room, what of a wall there is left, and how well the room beyond is known, null for one it leaves out. */
export type Way = Onward & Looked & { halves: Halves; beyond: Trod | null };

/** Whether an edge is left to the room beyond it, which has it too: each is drawn once, from the room west or north of it where both are shown. */
export const isLeftTo = ({ step: [dx, dy], beyond }: Way): boolean =>
  dx + dy < 0 && beyond !== null;

/** The halves of the wall at an edge that are not there, floor lying open between the rooms in their place. */
export const goneFrom = ({ halves }: Way): Half[] =>
  HALVES.filter((half) => !halves[half]);

/** What `known` has of the side `key`, where the maze has `stands`; nothing drawn while that is not laid. */
function lookedAt(
  { sides, opened, crossed }: Known,
  key: string,
  stands: () => Stands | undefined,
): Looked {
  if (!sides.has(key)) return { passing: 'unlooked', drawn: null };
  const there = stands();
  if (there === 'nothing') return { passing: 'open', drawn: null };
  if (there === undefined) return { passing: 'shut', drawn: null };
  if (there === 'wall') return { passing: 'shut', drawn: there };
  const isOpened = opened.has(key);
  // A portal opened leads elsewhere than to the room behind it. Only while it
  // leads nowhere does a look go on into that room, and then it is `crossed`.
  const isThrough = isOpened && (there === 'door' || crossed.has(key));
  return {
    passing: isThrough ? 'open' : 'shut',
    drawn: isOpened ? (there === 'portal' ? there : 'opened') : 'door',
  };
}

/** Of the rooms a map has only seen, those found joined to one stood in, and those found `loose`, which holds while it has `grownTo` things. */
type Joined = { grownTo: number; joined: Set<string>; loose: Set<string> };

const joinedKept = new WeakMap<Known, Joined>();

function joinedOf(known: Known): Joined {
  const { rooms, sides, opened, walked } = known;
  const grownTo = rooms.size + sides.size + opened.size + walked.size;
  const kept = joinedKept.get(known);
  if (kept?.grownTo === grownTo) return kept;
  // A map only grows, so what it had joined stays joined.
  const joined = kept?.joined ?? new Set<string>();
  const now = { grownTo, joined, loose: new Set<string>() };
  joinedKept.set(known, now);
  return now;
}

/**
 * How well floor `n`'s room of key `from` is known, null for one the map leaves
 * out: one it has never had, and one only seen that no rooms of the map join to
 * one stood in. The maze may be another than the room was seen in, and it would
 * show as a loose square with no way to it. Null too until enough of the maze is
 * laid to tell.
 */
export function shownAs(
  n: number,
  known: Known,
  from: string,
  standsAt: StandsAt,
): Trod | null {
  const { rooms, opened, walked } = known;
  if (walked.has(from)) return 'walked';
  const { joined, loose } = joinedOf(known);
  if (joined.has(from)) return 'seen';
  if (loose.has(from) || !rooms.has(from)) return null;
  const reached = new Set([from]);
  let isTold = true;
  // What is reached on the way is gone through in its turn, the nearest first.
  for (const at of reached) {
    if (walked.has(at) || joined.has(at)) {
      for (const one of reached) joined.add(one);
      return 'seen';
    }
    const room = rooms.get(at);
    for (const edge of room === undefined ? [] : edgesOf(n, room)) {
      const { side, key, next } = edge;
      if (!rooms.has(next) || reached.has(next)) continue;
      const stands = standsAt(side);
      if (stands === undefined) isTold = false;
      const isDoor = stands === 'door' || stands === 'portal';
      if (stands === 'nothing' || (isDoor && opened.has(key)))
        reached.add(next);
    }
  }
  if (isTold) for (const one of reached) loose.add(one);
  return null;
}

/** Whatever is of a room, by how well that is known. */
export type WithTrod = { trod: Trod };

/**
 * A room as a map shows it, by its key: where it is on the canvas, its four
 * edges, and the corners slanted walls take from it, `less`, or add to it,
 * `more`, as far as they were looked at. One it has `more` of draws the wall
 * across it where it `isAlone` there, the map leaving out that wall's own room.
 */
export type Shown = WithTrod &
  WithKey &
  OnCanvas & {
    ways: readonly Way[];
    less: readonly CutCorner[];
    more: ReadonlyArray<CutCorner & { isAlone: boolean }>;
  };

/** The rooms of `known` that may show on a canvas of `size`, in `maze` as it is laid there. */
export function shownIn(
  known: Known,
  view: MapView,
  size: Sized,
  { standsAt, halvesAt, aslantAt }: Maze,
): Shown[] {
  const { n, side: across } = view;
  const isMet = ({ joins }: AcrossCorner): boolean =>
    joins.every((key) => known.sides.has(key));
  const shown: Shown[] = [];
  for (const [key, room] of known.rooms) {
    const at = squareOf(view, size, room);
    // Its light reaches into the rooms beside it, which may show where it does not.
    if (!isShown(resized(at, 3 * across), size)) continue;
    const trod = shownAs(n, known, key, standsAt);
    if (trod === null) continue;
    const ways = edgesOf(n, room).map(({ step, side, key: on, next }) => {
      const looked = lookedAt(known, on, () => standsAt(side));
      return {
        step,
        next,
        ...looked,
        halves: looked.drawn === 'wall' ? halvesAt(side) : BOTH_HALVES,
        beyond: shownAs(n, known, next, standsAt),
      };
    });
    const { less, more } = aslantAt(room);
    shown.push({
      key,
      at,
      trod,
      ways,
      less: less
        .filter((cut) => isMet(cut))
        .map(({ corner }) => ({ at, corner })),
      more: more
        .filter((cut) => isMet(cut))
        .map(({ corner, of, east, south }) => ({
          at: {
            left: at.left + east * across,
            top: at.top + south * across,
            side: across,
          },
          corner,
          isAlone: shownAs(n, known, of, standsAt) === null,
        })),
    });
  }
  return shown;
}
