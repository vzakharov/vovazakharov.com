import type { InRoom } from '@/cube/entities/world';

import { cellMiddle, cellOf, CELLS, type Floor } from './floor';

/** The cells one with `room` on every side gets to from `from`, a crowded place to start from being let pass. */
function reachedFrom({ clear }: Floor, from: InRoom, room: number): number[] {
  const start = cellOf(from.v) * CELLS + cellOf(from.u);
  const isSeen = new Uint8Array(clear.length);
  isSeen[start] = 1;
  const reached = [start];
  for (const cell of reached) {
    const column = cell % CELLS;
    const beside = [
      ...(column > 0 ? [cell - 1] : []),
      ...(column < CELLS - 1 ? [cell + 1] : []),
      cell - CELLS,
      cell + CELLS,
    ];
    const isTight = (clear[cell] ?? 0) < room;
    for (const next of beside) {
      if (isSeen[next] !== 0) continue;
      // Out of a tight place, but never into one.
      const away = clear[next] ?? 0;
      if (away < room && !(isTight && away > (clear[cell] ?? 0))) continue;
      isSeen[next] = 1;
      reached.push(next);
    }
  }
  return reached;
}

type FreePlaceParams = { girth: number; room: number };

/**
 * A place on `floor` that one of such a `girth` gets to from `from`, with room
 * about it to do something in: whichever a roll of `[0, 1)` falls on, or the
 * roomiest there is where nowhere has so much.
 */
export function freePlace(
  floor: Floor,
  from: InRoom,
  { girth, room }: FreePlaceParams,
  rolled: number,
): InRoom {
  const reached = reachedFrom(floor, from, girth);
  const most = Math.max(...reached.map((cell) => floor.clear[cell] ?? 0));
  const enough = Math.min(most, room);
  const free = reached.filter((cell) => (floor.clear[cell] ?? 0) >= enough);
  const cell = free[Math.floor(rolled * free.length)] ?? free[0];
  if (cell === undefined) return from;
  return {
    u: cellMiddle(cell % CELLS),
    v: cellMiddle(Math.floor(cell / CELLS)),
  };
}
