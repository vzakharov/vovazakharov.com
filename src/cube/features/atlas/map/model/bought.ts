import type { Sized } from '@/kernel/shared/typings';

import type { Square } from '@/scene/shared/lib/plane';

import {
  type Cell,
  isViewers,
  type Lots,
  roomAt,
  type WithLots,
} from '@/cube/entities/world';

import { isShown, type MapView, resized, squareOf } from './view';

type Whose = {
  /** Whether the viewer is who bought it. */
  isOwn: boolean;
};

/** A room of one floor somebody bought. */
export type Bought = Cell & Whose;

/** What outlines a bought room: a square of the canvas about the room's middle. */
export type Plate = Square & Whose;

/** The share of a room's side its plate takes, clear of the walls. */
const PLATED = 0.72;

/** The fewest pixels a plate's side takes, however small its room. */
const LEAST = { own: 7, theirs: 5 };

/** The rooms of `lots`, by floor. */
function byFloor(lots: Lots): ReadonlyMap<number, readonly Bought[]> {
  const floors = new Map<number, Bought[]>();
  for (const key of lots.sold.keys()) {
    const { n, ...room } = roomAt(key);
    const floor = floors.get(n) ?? [];
    floor.push({ ...room, isOwn: isViewers(lots, key) });
    floors.set(n, floor);
  }
  return floors;
}

/**
 * A floor's rooms bought, as `lots` has them at each call. A map asks every
 * frame, so they are sorted by floor again only once `lots` answers with
 * another object.
 */
export function boughtFrom(
  lots: WithLots['lots'],
): (n: number) => readonly Bought[] {
  let sorted: { lots: Lots; floors: ReturnType<typeof byFloor> } | null = null;
  return (n) => {
    const now = lots();
    if (sorted?.lots !== now) sorted = { lots: now, floors: byFloor(now) };
    return sorted.floors.get(n) ?? [];
  };
}

/**
 * The plates of `bought`, rooms of `view`'s floor, that touch a canvas of
 * `size`: the viewer's own wherever they are, anybody else's only where the
 * map has the room.
 */
export function platesOf(
  bought: readonly Bought[],
  view: MapView,
  size: Sized,
  isCharted: (room: Cell) => boolean,
): Plate[] {
  const inside = view.side * PLATED;
  return bought.flatMap(({ isOwn, ...room }) => {
    const least = isOwn ? LEAST.own : LEAST.theirs;
    const plate = resized(squareOf(view, size, room), Math.max(inside, least));
    return isShown(plate, size) && (isOwn || isCharted(room))
      ? [{ ...plate, isOwn }]
      : [];
  });
}
