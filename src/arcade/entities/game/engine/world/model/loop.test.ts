import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { NOTHING } from '../../../design';
import { RACE } from '../../../design/index.test-only';
import { flood } from '../../law';
import { begin, bodiesSeen } from '../../round';
import { cellAt, isShut } from './board';
import { type Game, gameOf } from './game';
import { startOfRoad } from './loop';
import { tileAt, type World } from './world';

const SEEDS = Array.from({ length: 40 }, (_, n) => n + 1);
const BOARDS = [
  { wide: 25, tall: 17 },
  { wide: 49, tall: 37 },
  { wide: 97, tall: 17 },
  { wide: 17, tall: 17 },
];

const freeIn = ({ cells }: Game, world: World): number[] =>
  Array.from({ length: cells }, (_, cell) => cell).filter(
    (cell) => tileAt(world, cell) === NOTHING,
  );

/** Whether `cells` can all be got to from any one of them. */
function areJoined(game: Game, cells: readonly number[]): boolean {
  const among = new Set(cells);
  const seen = new Uint8Array(game.cells);
  const reached = flood(game, cells[0] ?? 0, seen, (cell) => among.has(cell));
  return reached === cells.length;
}

/** `road` shut from side to side at the cell in the middle of it. */
function shutAt({ wide }: Game, road: readonly number[], middle: number) {
  const across = [middle - 1, middle, middle + 1];
  const isAcross = across.every((cell) => road.includes(cell));
  const shut = isAcross ? across : [middle - wide, middle, middle + wide];
  return road.filter((cell) => !shut.includes(cell));
}

describe('a road', () => {
  for (const board of BOARDS) {
    const games = SEEDS.map((seed) =>
      gameOf({ ...RACE, seed, board: { ...RACE.board, ...board } }),
    );
    const gates = RACE.kinds[2]?.stock.count ?? 0;

    it(`comes round to where it began on ${board.wide} by ${board.tall}`, () => {
      for (const game of games) {
        const { seed } = game.design;
        const world = begin(game, 1);
        const road = freeIn(game, world);
        const middles = bodiesSeen(world)
          .filter(({ kind }) => kind === 2)
          .map(({ x, y }) => cellAt(game, x, y));
        assert.equal(new Set(middles).size, gates, String(seed));
        // Shut at any one place, it can still be gone the other way round.
        for (const middle of middles) {
          assert.ok(areJoined(game, shutAt(game, road, middle)), String(seed));
        }
      }
    });

    it(`has all of them begin on it, headed along it, on ${board.wide} by ${board.tall}`, () => {
      for (const game of games) {
        const world = begin(game, 1);
        const starts = [0, 1, 2, 3].map((nth) => startOfRoad(game, world, nth));
        assert.equal(new Set(starts.map((one) => one?.onCell)).size, 4);
        for (const start of starts) {
          assert.ok(
            start !== null && !isShut(game, tileAt(world, start.onCell)),
          );
          assert.equal(start.headed, starts[0]?.headed);
        }
      }
    });
  }

  it('is another in another game', () => {
    const roads = SEEDS.map((seed) => {
      const game = gameOf({ ...RACE, seed });
      return freeIn(game, begin(game, 1)).join(',');
    });
    assert.ok(new Set(roads).size > 8);
  });
});
