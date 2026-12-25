import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Design, NOTHING, stockOf, tileOf } from '../../design';
import { WELL } from '../designs.test-kit';
import { begin } from './begin';
import { lay } from './board';
import { type Game, gameOf, TELL_NOBODY } from './game';
import { clearRows } from './rows';
import { AT, tileAt, whole, type World } from './world';

const [QUARRY, LAID] = [2, 3];

/** `design` with its heap swept away and `rows` in its place, the last of them at the bottom: `q` is wanted, `x` laid. */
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
