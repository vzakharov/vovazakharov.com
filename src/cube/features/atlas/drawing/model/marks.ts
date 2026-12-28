import type { Sized } from '@/kernel/shared/typings';

import { clamp } from '@/scene/shared/lib/ease';
import type { Centred, Wide } from '@/scene/shared/lib/plane';

import type { Deed, WithDeeds } from '@/cube/entities/ledger';
import {
  type Cell,
  holeMiddle,
  type InRoom,
  roomAt,
} from '@/cube/entities/world';

import { isShown, type MapView, placeOf, resized, squareOf } from '../../chart';
import { byFloor } from './by-floor';
import type { Ends } from './ends';

/** What a map marks in a room: that it is an end of its floor, or what the player has left there. */
export type Mark = keyof Ends | Deed;

/** A mark on a canvas, as many pixels `across` as it is tall. */
export type Marked = Centred & Wide & { mark: Mark };

/** A room of one floor the player has left something in for good, and what. */
export type Done = Cell & { left: readonly Mark[] };

/** What the player has left on a floor, as `deeds` has it at each call. */
export const doneFrom = (
  deeds: WithDeeds['deeds'],
): ((n: number) => readonly Done[]) =>
  byFloor(deeds, (now) =>
    [...now].map(([key, left]) => {
      const { n, ...room } = roomAt(key);
      return [n, { ...room, left: [...left] }] as const;
    }),
  );

/** The share of a room's side a mark takes, and the fewest and most pixels it does. */
const SHARE = 0.5;
const LEAST = 10;
const MOST = 32;

const MIDDLE: InRoom = { u: 0.5, v: 0.5 };

/**
 * The marks of `view`'s floor that touch a canvas of `size`: its hole in its own
 * quarter of its room, and side by side in the middle of theirs the
 * landing and whatever of the player's is `done` there.
 */
export function marksOf(
  done: readonly Done[],
  { hole, landing }: Ends,
  view: MapView,
  size: Sized,
): Marked[] {
  const across = clamp(view.side * SHARE, LEAST, MOST);
  const inMiddle = new Map(done.map((room) => [placeOf(room), room]));
  if (landing !== null) {
    const key = placeOf(landing);
    const left = inMiddle.get(key)?.left ?? [];
    inMiddle.set(key, { ...landing, left: ['landing', ...left] });
  }
  /** `marks` side by side about the point `at` of `room`. */
  const placed = (room: Cell, marks: readonly Mark[], at: InRoom): Marked[] => {
    const { left, top, side } = squareOf(view, size, room);
    return marks.flatMap((mark, i) => {
      const off = (i - (marks.length - 1) / 2) * across;
      const centre = { x: left + at.u * side + off, y: top + at.v * side };
      const point = { left: centre.x, top: centre.y, side: 0 };
      const isIn = isShown(resized(point, across), size);
      return isIn ? [{ mark, centre, across }] : [];
    });
  };
  return [
    ...(hole === null ? [] : placed(hole, ['hole'], holeMiddle(hole.quarter))),
    ...[...inMiddle.values()].flatMap((room) =>
      placed(room, room.left, MIDDLE),
    ),
  ];
}
