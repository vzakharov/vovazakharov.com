import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Cell, cellsFrom, type Room, roomKey } from '../../room';
import { maze, mazeAfresh, type RolledMaze } from './maze';
import { DEEPEST_FLOOR } from './maze-dice';
import { CELL_SIDE } from './maze-lens';
import { farRoom, wallsFrom } from './maze-regions';
import { METRO_FLOOR } from './metro-rooms';
import { PORTAL_TILE } from './portal-counts';
import { squareHolding, wallsToTell } from './told-walls';

const WORLD = { seed: '20261114', maze: 7 };
/** A few squares of rooms each way, with a station among them. */
const ACROSS = 6 * CELL_SIDE;
const MIDDLE: Cell = { x: 262_352n, y: 262_192n };
const CORNERS: readonly Cell[] = [MIDDLE, { x: 0n, y: 0n }];

const on = (cell: Cell): Room => ({ n: METRO_FLOOR, ...cell });

/** The rooms of a patch that can be come to from no side of it. */
function shutIn(rolled: RolledMaze, corner: Cell): string[] {
  const beside = new Map<string, string[]>(
    cellsFrom(corner, ACROSS).map((cell) => [roomKey(on(cell)), []]),
  );
  const reached = new Set<string>();
  for (const wall of wallsFrom(corner, ACROSS)) {
    const [near, far] = [roomKey(on(wall)), roomKey(on(farRoom(wall)))];
    if (!beside.has(far)) reached.add(near);
    else if (rolled.cutKind(METRO_FLOOR, wall) !== 'wall') {
      beside.get(near)?.push(far);
      beside.get(far)?.push(near);
    }
  }
  const last = BigInt(ACROSS - 1);
  for (let along = 0n; along <= last; along += 1n) {
    reached.add(roomKey(on({ ...corner, x: corner.x + along })));
    reached.add(roomKey(on({ ...corner, y: corner.y + along })));
  }
  for (const room of reached)
    for (const next of beside.get(room) ?? []) reached.add(next);
  return [...beside.keys()].filter((room) => !reached.has(room));
}

describe('the metro', () => {
  const rolled = maze(WORLD);
  for (const corner of CORNERS) {
    const name = `about (${corner.x}, ${corner.y})`;

    it(`${name}: takes rooms, and shuts nobody in`, () => {
      const grounds = new Set(
        cellsFrom(corner, ACROSS).map((cell) => rolled.groundOf(on(cell))),
      );
      for (const ground of ['maze', 'tunnel', 'station'] as const)
        assert.ok(grounds.has(ground));
      assert.deepEqual(shutIn(rolled, corner), []);
    });

    it(`${name}: leaves each tile a wall for a portal`, () => {
      for (const { x, y } of cellsFrom(corner, ACROSS / Number(PORTAL_TILE))) {
        const tile = {
          x: corner.x + (x - corner.x) * PORTAL_TILE,
          y: corner.y + (y - corner.y) * PORTAL_TILE,
        };
        const walls = wallsFrom(tile, Number(PORTAL_TILE));
        assert.ok(
          walls.some((wall) => rolled.cutKind(METRO_FLOOR, wall) === 'wall'),
        );
      }
    });
  }

  it('is the same from wherever it is first asked about', () => {
    const afresh = mazeAfresh(WORLD);
    const squares = cellsFrom({ x: 0n, y: 0n }, ACROSS / CELL_SIDE).map(
      ({ x, y }) =>
        squareHolding(
          on({
            x: MIDDLE.x + x * BigInt(CELL_SIDE),
            y: MIDDLE.y + y * BigInt(CELL_SIDE),
          }),
        ),
    );
    for (const square of squares.toReversed())
      assert.deepEqual(
        wallsToTell(afresh, square),
        wallsToTell(rolled, square),
      );
  });

  it('runs on its own floor alone', () => {
    for (const n of [1, METRO_FLOOR - 1, METRO_FLOOR + 1, DEEPEST_FLOOR])
      assert.equal(rolled.groundOf({ n, x: 0n, y: 0n }), 'maze');
  });
});
