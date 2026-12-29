import type { Sized, WithWidth } from '@/kernel/shared/typings';

import type { Point } from '@/scene/shared/lib/plane';

import {
  type Cell,
  joinedTo,
  roomKey,
  type Step,
  STEPS,
  STRAIGHT,
} from '@/cube/entities/world';

import { isShown, type MapView, resized, squareOf } from '../../chart';
import type { Bought, Whose } from './bought';

/** Half a side of the line about rooms bought side by side by one player, from its middle. */
export type Border = Whose & WithWidth & { stroke: readonly [Point, Point] };

/** A room's sides, and the one a quarter-turn or three clockwise of each. */
const OUTWARD = [0, 1, 2, 3] as const;
const TURNED = { 1: [1, 2, 3, 0], 3: [3, 0, 1, 2] } as const;

/** The share of a lone room's side its border takes, clear of the walls. */
const BORDERED = 0.72;

/** The fewest pixels a lone room's border takes a side, however small the room. */
const LEAST = { own: 7, theirs: 5 };

/**
 * The borders of `bought`, rooms of `view`'s floor, that touch a canvas of
 * `size`: the viewer's own wherever they are, anybody else's only where the
 * map has the room. Neighbours of one owner share one border, whatever wall
 * stands between them.
 */
export function bordersOf(
  bought: readonly Bought[],
  view: MapView,
  size: Sized,
  isCharted: (room: Cell) => boolean,
): Border[] {
  const { n, side } = view;
  const laid = bought.filter((room) => room.isOwn || isCharted(room));
  const owners = new Map(
    laid.map(({ x, y, owner }) => [roomKey({ n, x, y }), owner]),
  );
  return laid.flatMap(({ x, y, owner, isOwn }) => {
    const room = { n, x, y };
    const across = Math.max(side * BORDERED, isOwn ? LEAST.own : LEAST.theirs);
    /** From the border of a lone room to the room's own side. */
    const margin = (side - across) / 2;
    const square = squareOf(view, size, room);
    const reached = Math.max(across, side + 2 * margin);
    if (!isShown(resized(square, reached), size)) return [];
    const middle = side / 2;
    const half = across / 2;
    const {
      beside: [beside],
      across: corners,
    } = joinedTo(room, STRAIGHT, (key) => owners.get(key) === owner);
    const at = ([east, south]: Step, [u, v]: Step, reach: number): Point => ({
      x: square.left + middle + east * half + u * reach,
      y: square.top + middle + south * half + v * reach,
    });
    return OUTWARD.filter((out) => !beside[out]).flatMap((out) =>
      ([1, 3] as const).map((turn) => {
        const way = TURNED[turn][out];
        // To its own corner, to the neighbour's border going on from it, or to
        // the one that turns out round the room beyond the corner.
        const beyond = corners[turn === 1 ? out : way] ? 2 * margin : margin;
        const reach = half + (beside[way] ? beyond : 0);
        return {
          isOwn,
          width: Math.max(1.5, across / 7),
          stroke: [
            at(STEPS[out], STEPS[way], 0),
            at(STEPS[out], STEPS[way], reach),
          ] as const,
        };
      }),
    );
  });
}
