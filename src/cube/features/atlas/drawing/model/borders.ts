import type { Sized, WithWidth } from '@/kernel/shared/typings';

import type { Point } from '@/scene/shared/lib/plane';

import {
  type Cell,
  roomKey,
  type Step,
  stepped,
  STEPS,
} from '@/cube/entities/world';

import { isShown, type MapView, resized, squareOf } from '../../chart';
import type { Bought, Whose } from './bought';

/** Half a side of the line about rooms bought side by side by one player, from its middle. */
export type Border = Whose & WithWidth & { stroke: readonly [Point, Point] };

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
    const isJoined = (...steps: Step[]) => {
      let on = room;
      for (const step of steps) on = stepped(on, step);
      return owners.get(roomKey(on)) === owner;
    };
    const at = ([east, south]: Step, [u, v]: Step, reach: number): Point => ({
      x: square.left + middle + east * half + u * reach,
      y: square.top + middle + south * half + v * reach,
    });
    return STEPS.filter((out) => !isJoined(out)).flatMap((out) =>
      STEPS.filter(([u, v]) => u * out[0] + v * out[1] === 0).map((way) => {
        // To its own corner, to the neighbour's border going on from it, or to
        // the one that turns out round the room beyond the corner.
        const beyond = isJoined(way, out) ? 2 * margin : margin;
        const reach = half + (isJoined(way) ? beyond : 0);
        return {
          isOwn,
          width: Math.max(1.5, across / 7),
          stroke: [at(out, way, 0), at(out, way, reach)] as const,
        };
      }),
    );
  });
}
