import { cellsFrom, type Room, STEPS, wallAcross } from '../../room';
import { CORNER_AT, HALVES, SIDE_MIDDLE, turnedCorner } from './corner';
import type { Laid } from './doorway';
import { opens } from './walls';

/** A point of a floor, in rooms east and south of the corner of one of them. */
export type Point = readonly [number, number];

/** Something that stands on a floor, from one point of it to another. */
export type Stretch = readonly [Point, Point];

type PointParams = { u: number; v: number };

/** The walls that stand within `reach` rooms of `eye`, straight and slanted, in rooms from the corner of its own. */
export function standing(
  walls: Pick<Laid, 'isOpenEast' | 'isOpenSouth' | 'slants'>,
  eye: Room,
  reach: number,
): Stretch[] {
  const { n, x, y } = eye;
  const first = { x: x - BigInt(reach), y: y - BigInt(reach) };
  return cellsFrom(first, 2 * reach + 1).flatMap((cell) => {
    const room = { n, ...cell };
    const point = ({ u, v }: PointParams): Point => [
      Number(cell.x - x) + u,
      Number(cell.y - y) + v,
    ];
    const halves = ([0, 1] as const).flatMap((side) => {
      const step = STEPS[side];
      if (opens(walls, room, step)) return [];
      const ends = side === 0 ? ([3, 0] as const) : ([1, 0] as const);
      return HALVES.filter((half) =>
        walls.slants.stands(wallAcross(room, step), half),
      ).map(
        (half) =>
          [point(CORNER_AT[ends[half]]), point(SIDE_MIDDLE[side])] as const,
      );
    });
    const slanted = walls.slants
      .cutsOf(room)
      .map(
        ({ corner }) =>
          [
            point(SIDE_MIDDLE[corner]),
            point(SIDE_MIDDLE[turnedCorner(corner, 1)]),
          ] as const,
      );
    return [...halves, ...slanted];
  });
}

/** How far a ray from `from` by `along` runs before it meets the stretch from `a` to `b`. */
export function meets(from: Point, along: Point, [a, b]: Stretch): number {
  const [ex, ey] = [b[0] - a[0], b[1] - a[1]];
  const [wx, wy] = [a[0] - from[0], a[1] - from[1]];
  const turn = along[0] * ey - along[1] * ex;
  const far = (wx * ey - wy * ex) / turn;
  const at = (wx * along[1] - wy * along[0]) / turn;
  return far >= 0 && at >= 0 && at <= 1 ? far : Infinity;
}
