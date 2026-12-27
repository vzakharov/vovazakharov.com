import { pick } from '@/kernel/shared/lib/collections';
import type { Sized } from '@/kernel/shared/typings';

import type { Cornered, Square } from '@/scene/shared/lib/plane';

import {
  type Cell,
  type DoorWall,
  type Sided,
  type Step,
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
  squareOf,
  wallKey,
} from '../../chart';

/** How well a room is known, the better drawn over the worse. */
export const TROD = ['seen', 'walked'] as const;
export type Trod = (typeof TROD)[number];

/** The rooms of a map that were stood in, or those only seen. */
export function* roomsOf(
  { rooms, walked }: Known,
  trod: Trod,
): Generator<Cell> {
  for (const [key, room] of rooms) {
    if (walked.has(key) === (trod === 'walked')) yield room;
  }
}

/** The share of a room's side that is lit: two rooms shut to each other show apart, whether or not a wall is drawn between them. */
const LIT = 0.7;

/** An edge of a room, on the `step` out of it: the keys of the room beyond it and of the wall along it. */
type Edge = Sided & { next: string; wall: string };

const edgesKept = new WeakMap<Cell, readonly Edge[]>();

/** The four edges of `room`, on floor `n`, worked out once while the map holds it, for a map is drawn every frame. */
function edgesOf(n: number, room: Cell): readonly Edge[] {
  const known = edgesKept.get(room);
  if (known !== undefined) return known;
  const here = { n, ...pick(room, 'x', 'y') };
  const made = STEPS.map((step) => ({
    step,
    next: placeOf(stepped(here, step)),
    wall: wallKey(wallAcross(here, step)),
  }));
  edgesKept.set(room, made);
  return made;
}

/** What a map knows of an edge of a room: that one can pass there, that one cannot, or nothing yet. */
type Passing = 'open' | 'shut' | 'unlooked';

/**
 * Whether a wall the map holds is a solid one in the maze as it stands, no door
 * in it. A map may have been seen in another maze.
 */
export type Standing = { isSolid: (wall: DoorWall) => boolean };

/**
 * What `known` has of an edge of the room of `key`. A solid wall met there shuts
 * it, though the player went through before the maze had it; one not met yet is
 * not told of. Two rooms stood in with no wall met between them are open to each
 * other: a map kept without its ways still shows a walk.
 */
function passingOf(
  { walls, opened, portals, crossed, walked }: Known,
  key: string,
  { next, wall }: Edge,
  isSolid: Standing['isSolid'],
): Passing {
  const met = walls.get(wall);
  if (met !== undefined && isSolid(met)) return 'shut';
  if (crossed.has(wall)) return 'open';
  // A portal leads elsewhere than to the room behind it.
  if (met !== undefined)
    return opened.has(wall) && !portals.has(wall) ? 'open' : 'shut';
  return walked.has(key) && walked.has(next) ? 'open' : 'unlooked';
}

/** The rooms of `known` whose light may show on a canvas of `size`, and where the rooms are. */
function* shownOf(
  { rooms }: Known,
  view: MapView,
  size: Sized,
): Generator<[string, Cell, Square]> {
  for (const [key, room] of rooms) {
    const at = squareOf(view, size, room);
    // Its light reaches into the rooms beside it, which may show where it does not.
    if (isShown(resized(at, 3 * view.side), size)) yield [key, room, at];
  }
}

type Box = Cornered & Sized;

/** What of a room whose square is `at` lies between `from` and `to` of a side from its middle on `step`, as wide as what is lit of it and `spare` pixels more on every hand but the near one. */
function reach(
  { left, top, side }: Square,
  [dx, dy]: Step,
  [from, to]: readonly [from: number, to: number],
  spare = 0,
): Box {
  const [near, far] = [from * side, to * side + spare];
  const half = (side * LIT) / 2 + spare;
  const start = (way: number) =>
    side / 2 + (way === 0 ? -half : way > 0 ? near : -far);
  const long = (way: number) => (way === 0 ? 2 * half : far - near);
  return {
    left: left + start(dx),
    top: top + start(dy),
    width: long(dx),
    height: long(dy),
  };
}

/**
 * What of the rooms of `known` stood in, or only seen, is lit on a canvas of
 * `size`: the middle of each, and the way between the middles of two open to
 * each other. A way is as well known as the lesser of its rooms.
 */
export function* litIn(
  known: Known,
  trod: Trod,
  view: MapView,
  size: Sized,
  isSolid: Standing['isSolid'],
): Generator<Box> {
  const { rooms, walked } = known;
  const isWalked = trod === 'walked';
  for (const [key, room, at] of shownOf(known, view, size)) {
    const isStood = walked.has(key);
    if (isStood === isWalked) yield reach(at, [1, 0], [-LIT / 2, LIT / 2]);
    for (const edge of edgesOf(view.n, room)) {
      const [dx, dy] = edge.step;
      // Each way once, from the room west or north of it.
      if (dx + dy < 0 || !rooms.has(edge.next)) continue;
      if ((isStood && walked.has(edge.next)) !== isWalked) continue;
      if (passingOf(known, key, edge, isSolid) !== 'open') continue;
      yield reach(at, edge.step, [-LIT / 2, 1 + LIT / 2]);
    }
  }
}

/**
 * Where a room's light starts to go out and where it is gone, as shares of its
 * side from its middle: towards a room not known, a little way into it but clear
 * of the light that goes out into it from another side; and towards one known.
 */
const GOES_OUT = {
  onwards: [0.2, 1 - LIT / 2],
  between: [0, 1 / 2],
} as const;

/** Light of a room that goes out towards an edge: all of it, `lit`; the part going out, `fading`; and the line from where it is whole to where it is gone. */
export type Fade = {
  trod: Trod;
  lit: Box;
  fading: Box;
  line: readonly [x0: number, y0: number, x1: number, y1: number];
};

/**
 * The light that goes out towards the edges nobody has looked at, of the rooms
 * of `known`, on a canvas of `size`. Towards a room not known it goes on past
 * the edge. Between two known it is out at the edge, going out from the middle
 * of each: the dark there is far wider than a wall's.
 */
export function* fadesIn(
  known: Known,
  view: MapView,
  size: Sized,
  isSolid: Standing['isSolid'],
): Generator<Fade> {
  const { rooms, walked } = known;
  for (const [key, room, at] of shownOf(known, view, size)) {
    for (const edge of edgesOf(view.n, room)) {
      if (passingOf(known, key, edge, isSolid) !== 'unlooked') continue;
      const { step, next } = edge;
      const span = GOES_OUT[rooms.has(next) ? 'between' : 'onwards'];
      const [dx, dy] = step;
      const x = at.left + at.side / 2;
      const y = at.top + at.side / 2;
      const [from, to] = [span[0] * at.side, span[1] * at.side];
      yield {
        trod: walked.has(key) ? 'walked' : 'seen',
        lit: reach(at, step, [0, span[1]]),
        // A pixel more, or the smoothed rim of what is lit would be left.
        fading: reach(at, step, span, 1),
        line: [x + dx * from, y + dy * from, x + dx * to, y + dy * to],
      };
    }
  }
}
