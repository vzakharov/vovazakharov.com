import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Design, NOTHING, stockOf, tileOf } from '../../../design';
import { WELL, WELLS } from '../../../design/index.test-only';
import { begin } from '../../round';
import {
  AT,
  type Game,
  gameOf,
  lay,
  TELL_NOBODY,
  tileAt,
  whole,
  type World,
} from '../../world';
import { clearRows } from './rows';

const [QUARRY, LAID] = [2, 3];

/**
 * `design` with its heap swept away and `rows` in its place, the last of them
 * at the bottom: `q` is wanted, `x` laid.
 */
function heaped(design: Design, rows: readonly string[]): [Game, World] {
  const game = gameOf(design);
  const world = begin(game, 1);
  const { cells, wide, tall } = game;
  for (let cell = 0; cell < cells; cell += 1) {
    if (tileAt(world, cell) !== 1) lay(game, world, cell, NOTHING);
  }
  for (const [nth, row] of rows.entries()) {
    const from = (tall - 1 - rows.length + nth) * wide + 1;
    for (let column = 0; column < row.length; column += 1) {
      const kind = { q: QUARRY, x: LAID }[row.charAt(column)] ?? NOTHING;
      lay(game, world, from + column, kind);
    }
  }
  return [game, world];
}

/** The lowest `count` rows between the walls, as `heaped` takes them; `c` is any other tile. */
const lowest = ({ wide, tall }: Game, world: World, count: number): string[] =>
  Array.from({ length: count }, (_, nth) =>
    Array.from({ length: wide - 2 }, (_cell, column) => {
      const cell = (tall - 1 - count + nth) * wide + 1 + column;
      return '. qxc'[tileAt(world, cell)] ?? '?';
    }).join(''),
  );

describe('a row that is full', () => {
  it('goes, and what lies above comes down a row', () => {
    const [game, world] = heaped(WELL, ['.q......', 'xxxqqxxx', 'q.x.....']);
    clearRows(game, world, TELL_NOBODY);
    assert.deepEqual(lowest(game, world, 3), [
      '........',
      '.q......',
      'q.x.....',
    ]);
    assert.equal(whole(world, AT.counts + QUARRY), 2);
    assert.ok(whole(world, AT.score) > 0);
  });

  it('goes together with every other that is', () => {
    const [game, world] = heaped(WELL, [
      '..x.....',
      'xxxxxxxx',
      '.x......',
      'qqqqxxxx',
    ]);
    clearRows(game, world, TELL_NOBODY);
    assert.deepEqual(lowest(game, world, 3), [
      '........',
      '..x.....',
      '.x......',
    ]);
  });

  it('stays where there is a gap in it', () => {
    const rows = ['xxxqqxx.', '.xxxxxxx'];
    const [game, world] = heaped(WELL, rows);
    clearRows(game, world, TELL_NOBODY);
    assert.deepEqual(lowest(game, world, 2), rows);
  });

  it('is all of what the wanted becomes, where that is a tile, and stays', () => {
    const turning: Design = {
      ...WELL,
      kinds: [
        ...WELL.kinds,
        tileOf({ role: 'changed', solid: true, stock: stockOf(0) }),
      ],
      rules: [
        {
          a: LAID,
          b: QUARRY,
          terms: 'row',
          does: [{ do: 'turn', to: 'b', into: 4 }],
          why: 'aim',
        },
      ],
    };
    const [game, world] = heaped(turning, ['x.......', 'xxqqqqxx']);
    clearRows(game, world, TELL_NOBODY);
    clearRows(game, world, TELL_NOBODY);
    assert.deepEqual(lowest(game, world, 2), ['x.......', 'cccccccc']);
  });
});

/** `design` with nothing in it but its walls, and `LAID` on every cell that `isLaid` says of. */
function strewn(
  design: Design,
  isLaid: (x: number, y: number) => boolean,
): [Game, World] {
  const game = gameOf(design);
  const world = begin(game, 1);
  for (let cell = 0; cell < game.cells; cell += 1) {
    const [x, y] = [cell % game.wide, Math.floor(cell / game.wide)];
    lay(game, world, cell, isLaid(x, y) ? LAID : NOTHING);
  }
  return [game, world];
}

const laidIn = ({ cells, wide }: Game, world: World): string[] =>
  Array.from({ length: cells }, (_, cell) => cell)
    .filter((cell) => tileAt(world, cell) === LAID)
    .map((cell) => `${String(cell % wide)},${String(Math.floor(cell / wide))}`);

/** How far a cell of the well to the middle is from there. */
const ring = (x: number, y: number): number =>
  Math.max(Math.abs(x - 8), Math.abs(y - 8));

describe('a row where down is another way', () => {
  it('is a column where that is sideways, and what is above comes along', () => {
    const [game, world] = strewn(
      WELLS.left,
      (x, y) => x === 2 || (x === 5 && y === 4),
    );
    clearRows(game, world, TELL_NOBODY);
    assert.deepEqual(laidIn(game, world), ['4,4']);
  });

  it('is a ring where that is to the middle, and what is outside it comes in', () => {
    const [game, world] = strewn(
      WELLS.centre,
      (x, y) =>
        ring(x, y) === 3 || (x === 8 && y === 3) || (x === 2 && y === 9),
    );
    clearRows(game, world, TELL_NOBODY);
    assert.deepEqual(laidIn(game, world), ['8,4', '3,9']);
  });

  it('stays where there is a gap in the ring', () => {
    const [game, world] = strewn(WELLS.centre, (x, y) => {
      const isGap = x === 11 && y === 9;
      return ring(x, y) === 3 && !isGap;
    });
    clearRows(game, world, TELL_NOBODY);
    assert.equal(laidIn(game, world).length, 23);
  });
});
