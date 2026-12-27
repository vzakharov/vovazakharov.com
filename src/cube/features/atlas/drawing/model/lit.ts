import type { Sized } from '@/kernel/shared/typings';

import type { Cornered } from '@/scene/shared/lib/plane';

import type { Cell, EastOrSouth } from '@/cube/entities/world';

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

/** The share of a room's side that is lit, clear of the border of one bought. */
const LIT = 0.56;

/** The way out of a room east or south: the keys of the room it leads to and of the wall it goes through. */
type Way = EastOrSouth & { next: string; wall: string };

const ways = new WeakMap<Cell, readonly Way[]>();

/** The ways out of `room`, worked out once while the map holds it, for a map is drawn every frame. */
function waysOf(room: Cell): readonly Way[] {
  const known = ways.get(room);
  if (known !== undefined) return known;
  const { x, y } = room;
  const made = [true, false].map((isEast) => ({
    isEast,
    next: placeOf(isEast ? { x: x + 1n, y } : { x, y: y + 1n }),
    wall: wallKey({ x, y, isEast }),
  }));
  ways.set(room, made);
  return made;
}

/**
 * What of the rooms of `known` stood in, or only seen, is lit on a canvas of
 * `size`: the middle of each, and the way between the middles of two side by
 * side, unless the map has a wall there that the player never went through. It
 * asks nothing of the maze, which may be another than the map was seen in. A
 * way is as well known as the lesser of its rooms.
 */
export function* litIn(
  known: Known,
  trod: Trod,
  view: MapView,
  size: Sized,
): Generator<Cornered & Sized> {
  const { rooms, walls, opened, portals, walked } = known;
  const isWalked = trod === 'walked';
  const { side } = view;
  const [short, long] = [side * LIT, side * (1 + LIT)];
  /** A portal leads elsewhere than to the room behind it. */
  const isWay = ({ next, wall }: Way): boolean =>
    rooms.has(next) &&
    (!walls.has(wall) || (opened.has(wall) && !portals.has(wall)));
  for (const [key, room] of rooms) {
    const at = squareOf(view, size, room);
    // A way out reaches into the room beyond, which may show where this one does not.
    if (!isShown({ ...at, side: 2 * side }, size)) continue;
    const isStood = walked.has(key);
    const left = at.left + (side - short) / 2;
    const top = at.top + (side - short) / 2;
    if (isStood === isWalked) yield { left, top, width: short, height: short };
    for (const way of waysOf(room)) {
      if ((isStood && walked.has(way.next)) !== isWalked || !isWay(way))
        continue;
      const [width, height] = way.isEast ? [long, short] : [short, long];
      yield { left, top, width, height };
    }
  }
}
