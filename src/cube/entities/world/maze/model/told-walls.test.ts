import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  CELL_SIDE,
  DEEPEST_FLOOR,
  type GridSquare,
  WALL_KINDS,
} from '../../floor';
import { type Ground, METRO_FLOOR } from '../../metro';
import { cellsFrom } from '../../room';
import { mazeAfresh } from './maze';
import { type Kinded, wallsOf } from './maze.test-kit';
import { distinctSquares, squareHolding, squareToTell } from './told-walls';

const WORLD = { seed: '20261114', maze: 7 };

/** The squares floor `n`'s `walls` are named in, each once. */
const squaresOf = (n: number, walls: readonly Kinded[]): GridSquare[] =>
  distinctSquares(walls.map(({ x, y }) => squareHolding({ n, x, y })));

describe('a maze told its walls', () => {
  for (const n of [1, 3, 5, 6, 7]) {
    it(`floor ${n}: answers as the one that told it`, () => {
      const laid = mazeAfresh(WORLD);
      const walls = wallsOf(laid, n);
      const told = mazeAfresh(WORLD);
      for (const square of squaresOf(n, walls)) {
        assert.equal(told.isTold(square), false);
        told.tell(square, squareToTell(laid, square));
        assert.equal(told.isTold(square), true);
      }
      assert.deepEqual(wallsOf(told, n), walls);
    });
  }

  it("tells what the metro's rooms are", () => {
    const laid = mazeAfresh(WORLD);
    const told = mazeAfresh(WORLD);
    const corner = { x: 262_384n, y: 262_224n };
    const grounds = new Set<Ground>();
    const stations = new Set<string>();
    let [backrooms, cameras] = [0, 0];
    for (const room of cellsFrom(corner, 4 * CELL_SIDE)) {
      const at = { n: METRO_FLOOR, ...room };
      const square = squareHolding(at);
      if (!told.isTold(square)) told.tell(square, squareToTell(laid, square));
      assert.equal(told.groundOf(at), laid.groundOf(at));
      assert.deepEqual(told.spansBy(at), laid.spansBy(at));
      const camera = told.cameraIn(at);
      assert.deepEqual(camera, laid.cameraIn(at));
      if (camera !== null) cameras += 1;
      assert.equal(told.isBackroom(at), laid.isBackroom(at));
      if (told.isBackroom(at)) backrooms += 1;
      const station = told.stationOf(at);
      assert.deepEqual(station, laid.stationOf(at));
      assert.equal(station !== null, told.groundOf(at) === 'station');
      grounds.add(told.groundOf(at));
      if (station !== null) stations.add(station.name);
    }
    assert.ok(grounds.has('station') && grounds.has('tunnel'));
    assert.equal(stations.size, 1);
    assert.equal(cameras, 1);
    assert.ok(backrooms > 0);
  });

  it('answers from what it was told, laying nothing', () => {
    const rolled = mazeAfresh(WORLD);
    const room = { n: DEEPEST_FLOOR, x: 2n ** 40n + 21n, y: 2n ** 41n + 3n };
    const square = squareHolding(room);
    for (const [place, kind] of WALL_KINDS.entries()) {
      rolled.tell(square, {
        kinds: new Uint8Array(512).fill(place),
        stations: [],
        cameras: [],
        spans: [],
      });
      const { n, ...at } = room;
      assert.equal(rolled.cutKind(n, { across: 'south', ...at }), kind);
    }
  });

  it('still refuses what is no wall of the floor', () => {
    const rolled = mazeAfresh(WORLD);
    const square = squareHolding({ n: 4, x: 0n, y: 0n });
    rolled.tell(square, squareToTell(rolled, square));
    assert.throws(() => rolled.cutKind(4, { across: 'east', x: 7n, y: 0n }));
    assert.throws(() => rolled.cutKind(4, { across: 'east', x: -1n, y: 0n }));
  });
});
