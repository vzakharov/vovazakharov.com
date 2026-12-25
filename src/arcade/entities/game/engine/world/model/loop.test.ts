import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { NOTHING } from '../../../design';
import { flood } from '../../law';
import { begin, bodiesSeen } from '../../play';
import { RACE } from '../../races.test-kit';
import { cellAt, isShut } from './board';
import { gameOf } from './game';
import { roadCells, startOfRoad } from './loop';
import { tileAt } from './world';

const SEEDS = Array.from({ length: 40 }, (_, n) => n + 1);
const BOARDS = [
  { wide: 25, tall: 17 },
  { wide: 49, tall: 37 },
  { wide: 97, tall: 17 },
  { wide: 17, tall: 17 },
];

describe('a road', () => {
  for (const board of BOARDS) {
    const game = gameOf({ ...RACE, board: { ...RACE.board, ...board } });
    const gates = game.design.kinds[2]?.stock.count ?? 0;

    it(`comes round to where it began on ${board.wide} by ${board.tall}`, () => {
      for (const seed of SEEDS) {
        const world = begin(game, seed);
        const isRoad = (cell: number) => tileAt(world, cell) === NOTHING;
        const road = Array.from(
          { length: game.cells },
          (_, cell) => cell,
        ).filter((cell) => isRoad(cell));
        const middles = bodiesSeen(world)
          .filter(({ kind }) => kind === 2)
          .map(({ x, y }) => cellAt(game, x, y));
        assert.equal(new Set(middles).size, gates, String(seed));
        // Shut at any one place, it can still be gone the other way round.
        for (const middle of middles) {
          const across = [middle - 1, middle, middle + 1];
          const along = [middle - game.wide, middle, middle + game.wide];
          const shut = across.every((cell) => isRoad(cell)) ? across : along;
          const isOpen = (cell: number) => isRoad(cell) && !shut.includes(cell);
          const left = road.filter((cell) => isOpen(cell));
          const seen = new Uint8Array(game.cells);
          assert.equal(flood(game, left[0] ?? 0, seen, isOpen), left.length);
        }
      }
    });

    it(`has all of them begin on it, headed along it, on ${board.wide} by ${board.tall}`, () => {
      for (const seed of SEEDS) {
        const world = begin(game, seed);
        const starts = [0, 1, 2, 3].map((nth) => startOfRoad(game, world, nth));
        assert.equal(new Set(starts.map((one) => one?.cell)).size, 4);
        for (const start of starts) {
          assert.ok(start !== null && !isShut(game, tileAt(world, start.cell)));
          assert.equal(start.heading, starts[0]?.heading);
        }
      }
    });
  }

  it('is another for another seed', () => {
    const game = gameOf(RACE);
    const roads = SEEDS.map((seed) =>
      roadCells(game, begin(game, seed))
        .toSorted((a, b) => a - b)
        .join(),
    );
    assert.ok(new Set(roads).size > 8);
  });
});
