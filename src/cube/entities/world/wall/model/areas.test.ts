import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { maze } from '../../maze';
import { cellsFrom, type Room, roomKey, STEPS, wallAcross } from '../../room';
import { CORNER_AT, HALVES, SIDE_MIDDLE, turnedCorner } from './corner';
import { mazeDoored } from './doorway';
import { planted } from './planted';
import { seenFrom } from './rooms';
import { opens } from './walls';
import { drawsFrom } from './walls.test-kit';

const walls = mazeDoored(maze(planted));

type Point = readonly [number, number];

type PointParams = { u: number; v: number };

/** Everything that stands on the floor within `reach` rooms of `eye`, as stretches from the corner of its room. */
function standing(eye: Room, reach: number): Array<readonly [Point, Point]> {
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
function meets(
  from: Point,
  along: Point,
  [a, b]: readonly [Point, Point],
): number {
  const [ex, ey] = [b[0] - a[0], b[1] - a[1]];
  const [wx, wy] = [a[0] - from[0], a[1] - from[1]];
  const turn = along[0] * ey - along[1] * ex;
  const far = (wx * ey - wy * ex) / turn;
  const at = (wx * along[1] - wy * along[0]) / turn;
  return far >= 0 && at >= 0 && at <= 1 ? far : Infinity;
}

const REACH = 7;

describe('sight past slanted walls', () => {
  const rooms = cellsFrom({ x: 40_000n, y: 1234n }, 40)
    .map((cell): Room => ({ n: 20, ...cell }))
    .filter((room) => walls.slants.cutsOf(room).length > 0);

  it('reaches every room a ray does from anywhere in a room', () => {
    const random = drawsFrom(1);
    for (const eye of rooms) {
      const stretches = standing(eye, REACH);
      const seen = new Set(
        seenFrom(eye, REACH, walls).map((room) => roomKey(room)),
      );
      for (let ray = 0; ray < 60; ray += 1) {
        const from: Point = [random(), random()];
        const angle = 2 * Math.PI * random();
        const along: Point = [Math.cos(angle), Math.sin(angle)];
        const far = Math.min(
          REACH - 1,
          ...stretches.map((stretch) => meets(from, along, stretch)),
        );
        for (let on = 0; on < far - 0.01; on += 0.01) {
          const room = {
            ...eye,
            x: eye.x + BigInt(Math.floor(from[0] + along[0] * on)),
            y: eye.y + BigInt(Math.floor(from[1] + along[1] * on)),
          };
          assert.ok(
            seen.has(roomKey(room)),
            `${roomKey(eye)} → ${roomKey(room)}`,
          );
        }
      }
    }
  });
});
