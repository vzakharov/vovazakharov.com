import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Stop } from '../../chart';
import {
  CELL_SIDE,
  cornerOfTile,
  DEEPEST_FLOOR,
  farRoom,
  PORTAL_TILE,
  tileOf,
  wallsFrom,
} from '../../floor';
import { METRO_FLOOR, METRO_LAYOUT } from '../../metro';
import { type Cell, cellsFrom, type Room, roomKey } from '../../room';
import { maze, mazeAfresh, type RolledMaze } from './maze';
import { digest } from './maze.test-kit';
import { squareHolding, squareToTell } from './told-walls';

const WORLD = { seed: '20261114', maze: 7 };
/** A few squares of rooms each way, with a station among them. */
const ACROSS = 6 * CELL_SIDE;
const MIDDLE: Cell = { x: 262_352n, y: 262_192n };
const CORNERS: readonly Cell[] = [MIDDLE, { x: 0n, y: 0n }];
/** One where a line ends a short way from its last turn, so that a platform reaches past halfway. */
const ENDING: Cell = { x: 72_440n, y: 92_416n };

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
  const isBackroom = (cell: Cell): boolean => rolled.isBackroom(on(cell));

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
      const across = Number(PORTAL_TILE);
      for (const tile of cellsFrom(tileOf(corner), ACROSS / across)) {
        const walls = wallsFrom(cornerOfTile(tile), across);
        assert.ok(
          walls.some((wall) => rolled.cutKind(METRO_FLOOR, wall) === 'wall'),
        );
      }
    });
  }

  for (const corner of [...CORNERS, ENDING]) {
    it(`has every room of a station know which it is of, about (${corner.x}, ${corner.y})`, () => {
      const at = new Map<string, number>();
      for (const room of cellsFrom(corner, ACROSS).map((cell) => on(cell))) {
        const station = rolled.stationOf(room);
        assert.equal(station !== null, rolled.groundOf(room) === 'station');
        if (station === null) continue;
        const key = station.at.join('/');
        at.set(key, (at.get(key) ?? 0) + 1);
      }
      // No scatter of rooms is another's: a patch has one or two stations whole.
      assert.ok(at.size > 0 && at.size <= 9);
    });
  }

  it('has doors alone lead to a backroom', () => {
    const ways = new Set<string>();
    for (const wall of wallsFrom(MIDDLE, ACROSS)) {
      const kind = rolled.cutKind(METRO_FLOOR, wall);
      const sides = [wall, farRoom(wall)];
      if (kind === 'wall') continue;
      const [near, far] = sides.map((side) => isBackroom(side));
      if (near === far) continue;
      assert.equal(kind, 'door', `${wall.x}/${wall.y} ${wall.across}`);
      for (const side of sides)
        if (!isBackroom(side)) ways.add(rolled.groundOf(on(side)));
    }
    assert.ok(ways.has('tunnel') && ways.has('maze'));
  });

  it('asks no door of a region it runs by with all its openings left', () => {
    const corner = { x: 200_400n, y: 90_224n };
    for (const cell of cellsFrom(corner, 2 * CELL_SIDE))
      assert.equal(isBackroom(cell), false);
  });

  it('watches each station from a platform of its own, clear of the columns', () => {
    const stations = new Map<string, Stop>();
    for (const cell of CORNERS.flatMap((corner) => cellsFrom(corner, ACROSS))) {
      const station = rolled.stationOf(on(cell));
      if (station !== null) stations.set(station.at.join('/'), station);
    }
    assert.ok(stations.size > 0);
    for (const station of stations.values()) {
      const watched = rolled.watchedAt(station.at);
      assert.deepEqual(watched?.station, station);
      const { u, v, ...room } = watched.camera;
      assert.deepEqual(rolled.stationOf(room), station);
      assert.deepEqual(rolled.cameraIn(room), watched.camera);
      // Between the rows its lamps are in.
      for (const row of [0.25, 0.75]) assert.ok(Math.abs(v - row) > 0.13);
      const fromColumns = [0, 1].flatMap((east) =>
        [0, 1].map((south) => Math.hypot(u - east, v - south)),
      );
      assert.ok(Math.min(...fromColumns) > 0.1);
    }
  });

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
        squareToTell(afresh, square),
        squareToTell(rolled, square),
      );
  });

  // Another digest wants the next number: see `METRO_LAYOUT`.
  it('has its walls where its number says', () => {
    const kinds = CORNERS.flatMap((corner) =>
      wallsFrom(corner, ACROSS).map((wall) =>
        rolled.cutKind(METRO_FLOOR, wall),
      ),
    );
    assert.deepEqual([METRO_LAYOUT, digest(kinds.join(','))], [3, 'f75f538f']);
  });

  it('runs on its own floor alone', () => {
    for (const n of [1, METRO_FLOOR - 1, METRO_FLOOR + 1, DEEPEST_FLOOR])
      assert.equal(rolled.groundOf({ n, x: 0n, y: 0n }), 'maze');
  });
});
