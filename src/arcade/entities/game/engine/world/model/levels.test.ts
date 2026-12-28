import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Board, Pull } from '../../../design';
import { firstTurn, flanksOf, heightIn, levelsOf } from './levels';

const BOARD: Board = { wide: 9, tall: 7, plan: 'open', wall: 1 };
const PULLS = [
  'down',
  'left',
  'right',
  'centre',
  'out',
] as const satisfies readonly Pull[];

const turnsOf = (pull: Pull): readonly number[] =>
  pull === 'centre' || pull === 'out' ? [0, 2] : [0, 1, 2, 3];

const at = (x: number, y: number): number => y * BOARD.wide + x;

describe('levelsOf', () => {
  it('has every cell once, at its own height', () => {
    for (const pull of PULLS) {
      const levels = levelsOf(BOARD, pull);
      for (const turn of turnsOf(pull)) {
        const all = (levels[turn] ?? []).flatMap((cells, height) =>
          cells.filter((cell) => cell >= 0).map((cell) => ({ cell, height })),
        );
        const cells = new Set(all.map(({ cell }) => cell));
        assert.equal(all.length, BOARD.wide * BOARD.tall);
        assert.equal(cells.size, all.length);
        for (const { cell, height } of all) {
          assert.equal(heightIn(BOARD, pull, turn, cell), height);
        }
      }
    }
  });

  it('is columns where down is sideways, and rings where it is to a point', () => {
    const lowest = (pull: Pull) =>
      levelsOf(BOARD, pull)[firstTurn(pull)]?.[0] ?? [];
    const column = (x: number) =>
      Array.from({ length: BOARD.tall }, (_, y) => at(x, y));
    assert.deepEqual(lowest('left'), column(0));
    assert.deepEqual(lowest('right'), column(BOARD.wide - 1));
    assert.deepEqual(lowest('centre'), [at(4, 3)]);
    assert.ok(lowest('out').includes(at(0, 0)));
    assert.ok(!lowest('out').includes(at(4, 0)));
  });
});

describe('flanksOf', () => {
  it('goes down a cell at a time, and through no cell twice', () => {
    for (const pull of PULLS) {
      const flanks = flanksOf(BOARD, pull);
      for (const turn of turnsOf(pull)) {
        const lines = (flanks[turn] ?? []).flat();
        const cells = lines.flat();
        assert.equal(new Set(cells).size, cells.length);
        assert.ok(cells.length >= (BOARD.wide - 2) * (BOARD.tall - 2) - 1);
        for (const line of lines) {
          for (const [nth, cell] of line.slice(1).entries()) {
            const above = heightIn(BOARD, pull, turn, line[nth] ?? 0);
            assert.equal(heightIn(BOARD, pull, turn, cell), above - 1);
          }
        }
      }
    }
  });
});
