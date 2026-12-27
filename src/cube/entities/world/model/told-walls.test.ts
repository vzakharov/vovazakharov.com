import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { WALL_KINDS } from './doorways';
import { type Kinded, wallsOf } from './doorways.test-kit';
import { mazeAfresh } from './maze';
import type { GridSquare } from './maze-bends';
import { DEEPEST_FLOOR } from './maze-dice';
import { squareHolding, squareKey, wallsToTell } from './told-walls';

const WORLD = { seed: '20261114', maze: 7 };

/** The squares floor `n`'s `walls` are named in, each once. */
const squaresOf = (n: number, walls: readonly Kinded[]): GridSquare[] => [
  ...new Map(
    walls.map(({ x, y }) => {
      const square = squareHolding({ n, x, y });
      return [squareKey(square), square] as const;
    }),
  ).values(),
];

describe('a maze told its walls', () => {
  for (const n of [1, 3, 5, 6, 7]) {
    it(`floor ${n}: answers as the one that told it`, () => {
      const laid = mazeAfresh(WORLD);
      const walls = wallsOf(laid, n);
      const told = mazeAfresh(WORLD);
      for (const square of squaresOf(n, walls)) {
        assert.equal(told.isTold(square), false);
        told.tell(square, wallsToTell(laid, square));
        assert.equal(told.isTold(square), true);
      }
      assert.deepEqual(wallsOf(told, n), walls);
    });
  }

  it('answers from what it was told, laying nothing', () => {
    const rolled = mazeAfresh(WORLD);
    const room = { n: DEEPEST_FLOOR, x: 2n ** 40n + 21n, y: 2n ** 41n + 3n };
    const square = squareHolding(room);
    for (const [place, kind] of WALL_KINDS.entries()) {
      rolled.tell(square, new Uint8Array(512).fill(place));
      const { n, ...at } = room;
      assert.equal(rolled.cutKind(n, { across: 'south', ...at }), kind);
    }
  });

  it('still refuses what is no wall of the floor', () => {
    const rolled = mazeAfresh(WORLD);
    const square = squareHolding({ n: 4, x: 0n, y: 0n });
    rolled.tell(square, wallsToTell(rolled, square));
    assert.throws(() => rolled.cutKind(4, { across: 'east', x: 7n, y: 0n }));
    assert.throws(() => rolled.cutKind(4, { across: 'east', x: -1n, y: 0n }));
  });
});
