import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Design, NOTHING, type Pull } from '../../../design';
import { DESIGNS, WELLS } from '../../../design/index.test-only';
import { flood } from '../../law';
import { type Game, gameOf, tileAt, type World } from '../../world';
import { begin } from './begin';

const { LEDGES } = DESIGNS;

const ledgesTo = (pull: Pull): Design => ({
  ...LEDGES,
  board: { ...LEDGES.board, wide: 21, tall: 21 },
  laws: { ...LEDGES.laws, pull },
});

const isFreeIn =
  (world: World) =>
  (cell: number): boolean =>
    tileAt(world, cell) === NOTHING;

const freeIn = ({ cells }: Game, world: World): number[] =>
  Array.from({ length: cells }, (_, cell) => cell).filter(isFreeIn(world));

describe('ledges', () => {
  it('shut nobody in, whichever way is down', () => {
    for (const pull of ['down', 'left', 'right', 'centre', 'out'] as const) {
      for (let seed = 1; seed <= 20; seed += 1) {
        const game = gameOf({
          ...ledgesTo(pull),
          kinds: LEDGES.kinds.slice(0, 4),
          seed,
        });
        const world = begin(game, 1);
        const free = freeIn(game, world);
        const seen = new Uint8Array(game.cells);
        const reached = flood(game, free[0] ?? 0, seen, isFreeIn(world));
        assert.equal(reached, free.length, `${pull} ${String(seed)}`);
        assert.ok(free.length < 19 * 19, 'and there are some');
      }
    }
  });
});

describe('a well that pieces leave to all four sides', () => {
  it('has its corners filled, and a way out between them', () => {
    const game = gameOf(WELLS.out);
    const world = begin(game, 1);
    const at = (x: number, y: number) => tileAt(world, y * game.wide + x);
    for (const x of [1, 4, 11, 14]) {
      for (const y of [1, 4, 11, 14]) assert.equal(at(x, y), 1);
    }
    for (const n of [5, 7, 10]) {
      for (const [x, y] of [
        [n, 6],
        [6, n],
      ] as const) {
        assert.notEqual(at(x, y), 1);
      }
    }
  });
});
