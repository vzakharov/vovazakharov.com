import type { Sized } from '@/kernel/shared/typings';

import { clamp } from '@/scene/shared/lib/ease';
import type { Centred, Wide } from '@/scene/shared/lib/plane';

import type { Deed, GameAt, WithDeeds } from '@/cube/entities/ledger';
import { type Cell, holeMiddle, type InRoom } from '@/cube/entities/world';

import { isShown, type MapView, placeOf, resized, squareOf } from '../../chart';
import { byFloor } from './by-floor';
import type { Ends } from './ends';

/** What a map marks in a room: that it is an end of its floor or a restroom, or what the player has left there. */
export type Mark = keyof Ends | 'restroom' | Deed['about'];

/** A mark on a canvas, as many pixels `across` as it is tall. */
export type Marked = Centred & Wide & { mark: Mark };

/** A room of one floor the player has left something in, and what. */
export type Done = Cell & { left: readonly Mark[] };

/** Whether there is such a machine in the cube, holding that very game; undefined until that is looked up, which asking starts. */
export type Holding = { isHeld: (game: GameAt) => boolean | undefined };

/**
 * What the player has left on a floor and is there still, as `deeds` has it at
 * each call: the ledger keeps a score whose machine has gone from the maze, or
 * has come to hold another game. A score still looked up is left out until
 * `isWhole`.
 */
export function doneFrom({ deeds, isHeld }: WithDeeds & Holding): (
  n: number,
) => {
  done: readonly Done[];
  isWhole: boolean;
} {
  const leftOn = byFloor(deeds, (now) =>
    [...now].map(([key, all]) => [key, { all }] as const),
  );
  return (n) => {
    let isWhole = true;
    const isThere = (deed: Deed): boolean => {
      if (deed.about === 'drawing') return true;
      const isStill = isHeld(deed);
      if (isStill === undefined) isWhole = false;
      return isStill === true;
    };
    const done = leftOn(n).map(({ all, ...cell }) => {
      const left = new Set(
        all.filter((deed) => isThere(deed)).map(({ about }) => about),
      );
      return { ...cell, left: [...left] };
    });
    return { done, isWhole };
  };
}

/** The share of a room's side a mark takes, and the fewest and most pixels it does. */
const SHARE = 0.5;
const LEAST = 10;
const MOST = 32;

const MIDDLE: InRoom = { u: 0.5, v: 0.5 };

/**
 * The marks of `view`'s floor that touch a canvas of `size`: its hole in its own
 * quarter of its room, and side by side in the middle of theirs the landing,
 * the `restrooms` and whatever of the player's is `done` there.
 */
export function marksOf(
  done: readonly Done[],
  { hole, landing }: Ends,
  restrooms: readonly Cell[],
  view: MapView,
  size: Sized,
): Marked[] {
  const across = clamp(view.side * SHARE, LEAST, MOST);
  const inMiddle = new Map(done.map((room) => [placeOf(room), room]));
  const first = (room: Cell, mark: Mark): void => {
    const key = placeOf(room);
    const left = inMiddle.get(key)?.left ?? [];
    inMiddle.set(key, { ...room, left: [mark, ...left] });
  };
  for (const restroom of restrooms) first(restroom, 'restroom');
  if (landing !== null) first(landing, 'landing');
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
