import { pick } from '@/kernel/shared/lib/collections';
import type { Sized } from '@/kernel/shared/typings';

import type { Cornered, Square } from '@/scene/shared/lib/plane';

import type { Cell, DoorWall, EastOrSouth } from '@/cube/entities/world';

import {
  isShown,
  type Known,
  type MapView,
  placeOf,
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

/** The way out of a room east or south: the keys of the room it leads to and of the wall it goes through. */
type Way = EastOrSouth & { next: string; wall: string };

const waysKept = new WeakMap<Cell, readonly Way[]>();

/** The ways out of `room`, worked out once while the map holds it, for a map is drawn every frame. */
function waysOf(room: Cell): readonly Way[] {
  const known = waysKept.get(room);
  if (known !== undefined) return known;
  const { x, y } = room;
  const made = [true, false].map((isEast) => ({
    isEast,
    next: placeOf(isEast ? { x: x + 1n, y } : { x, y: y + 1n }),
    wall: wallKey({ x, y, isEast }),
  }));
  waysKept.set(room, made);
  return made;
}

/** What a map knows of a wall between two of its rooms: that one can pass, that one cannot, or nothing yet. */
type Between = 'open' | 'shut' | 'unlooked';

/**
 * What `known` has between the room of `key` and the one `way` leads to, null
 * where it has no such room. It asks nothing of the maze, which may be another
 * than the map was seen in. Two rooms stood in with no wall met between them
 * are open to each other: a map kept without its ways still shows a walk.
 */
function betweenOf(
  { rooms, walls, opened, portals, crossed, walked }: Known,
  key: string,
  { next, wall }: Way,
): Between | null {
  if (!rooms.has(next)) return null;
  if (crossed.has(wall)) return 'open';
  // A portal leads elsewhere than to the room behind it.
  if (walls.has(wall))
    return opened.has(wall) && !portals.has(wall) ? 'open' : 'shut';
  return walked.has(key) && walked.has(next) ? 'open' : 'unlooked';
}

/** The rooms of `known` that may show on a canvas of `size`, or whose ways out may, and where. */
function* shownOf(
  { rooms }: Known,
  view: MapView,
  size: Sized,
): Generator<[string, Cell, Square]> {
  for (const [key, room] of rooms) {
    const at = squareOf(view, size, room);
    // A way out reaches into the room beyond, which may show where this one does not.
    if (isShown({ ...at, side: 2 * view.side }, size)) yield [key, room, at];
  }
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
): Generator<Cornered & Sized> {
  const { walked } = known;
  const isWalked = trod === 'walked';
  const { side } = view;
  const [short, long] = [side * LIT, side * (1 + LIT)];
  for (const [key, room, at] of shownOf(known, view, size)) {
    const isStood = walked.has(key);
    const left = at.left + (side - short) / 2;
    const top = at.top + (side - short) / 2;
    if (isStood === isWalked) yield { left, top, width: short, height: short };
    for (const way of waysOf(room)) {
      if ((isStood && walked.has(way.next)) !== isWalked) continue;
      if (betweenOf(known, key, way) !== 'open') continue;
      const [width, height] = way.isEast ? [long, short] : [short, long];
      yield { left, top, width, height };
    }
  }
}

/**
 * The walls between two rooms of `known` that it cannot tell of, by the square
 * of the room each is the east or south wall of: those never looked at, and
 * those met that the maze has no more, which `isGone` says.
 */
export function* untoldIn(
  known: Known,
  view: MapView,
  size: Sized,
  isGone: (wall: DoorWall) => boolean,
): Generator<EastOrSouth & Cornered> {
  for (const [key, room, { left, top }] of shownOf(known, view, size)) {
    for (const way of waysOf(room)) {
      const between = betweenOf(known, key, way);
      const met = known.walls.get(way.wall);
      if (
        between === 'unlooked' ||
        (between === 'shut' && met !== undefined && isGone(met))
      )
        yield { ...pick(way, 'isEast'), left, top };
    }
  }
}
