import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PAD } from '@/arcade/shared/pad';

import {
  bodyOf,
  type Design,
  NOTHING,
  PLAIN_LAWS,
  type Pull,
  stockOf,
  tileOf,
  YOU,
} from '../../../design';
import { LAMPS } from '../../../design/index.test-only';
import { tick } from '../../play';
import { begin } from '../../round';
import {
  AT,
  bring,
  type Game,
  gameOf,
  lay,
  PLAYER,
  setReal,
  TELL_NOBODY,
  tileAt,
  whole,
  type World,
  X,
  Y,
} from '../../world';
import { LOOK } from './matter';

const [DIRT, BAG, HUNTER] = [1, 2, 3];
const HANGS = 24;

/** Bags in dirt that the player digs, and a hunter that stands about. */
const MINE: Design = {
  ...LAMPS,
  board: { wide: 12, tall: 10, plan: 'solid', wall: DIRT },
  laws: PLAIN_LAWS,
  control: 'walk',
  kinds: [
    bodyOf({ role: 'you', speed: 7, gait: 'cells', stock: stockOf(1) }),
    tileOf({ role: 'ground', solid: true, dug: true, stock: stockOf(0) }),
    tileOf({
      role: 'hazard',
      solid: true,
      falls: true,
      hangs: HANGS,
      shoved: true,
      stock: stockOf(0),
    }),
    bodyOf({ role: 'foe', drive: { do: 'still' }, stock: stockOf(0) }),
  ],
  rules: [
    {
      a: HUNTER,
      b: BAG,
      terms: 'any',
      does: [{ do: 'end', to: 'a' }],
      why: 'means',
    },
    {
      a: YOU,
      b: BAG,
      terms: 'any',
      does: [{ do: 'end', to: 'a' }],
      why: 'peril',
    },
  ],
  aim: { want: 'last', ticks: 1e6 },
  leads: [],
};

/** A mine that is all dirt but for `hollow`, with a bag at (5, 3) and the player at (`x`, `y`). */
function mineWith(
  hollow: ReadonlyArray<readonly [number, number]>,
  [x, y]: readonly [number, number],
  pull: Pull = 'none',
): { game: Game; world: World; at: (x: number, y: number) => number } {
  const game = gameOf({ ...MINE, laws: { ...MINE.laws, pull } });
  const world = begin(game, 3);
  const at = (column: number, row: number) => row * game.wide + column;
  for (let cell = 0; cell < game.cells; cell += 1) lay(game, world, cell, DIRT);
  for (const [cx, cy] of [...hollow, [x, y] as const]) {
    lay(game, world, at(cx, cy), NOTHING);
  }
  lay(game, world, at(5, 3), BAG);
  setReal(world, PLAYER, X, x + 0.5);
  setReal(world, PLAYER, Y, y + 0.5);
  world.whole[AT.safe] = 0;
  return { game, world, at };
}

const run = (game: Game, world: World, ticks: number, input = 0): void => {
  for (let n = 0; n < ticks; n += 1) tick(game, world, input, TELL_NOBODY);
};

describe('a bag', () => {
  it('stays where it is while there is dirt below it', () => {
    const { game, world, at } = mineWith([], [9, 7]);
    run(game, world, 200);
    assert.equal(tileAt(world, at(5, 3)), BAG);
  });

  it('hangs on for a while once it is dug out, and falls to the bottom', () => {
    const shaft = [4, 5, 6].map((row) => [5, row] as const);
    const { game, world, at } = mineWith(shaft, [9, 7]);
    run(game, world, HANGS - 7);
    assert.equal(tileAt(world, at(5, 3)), BAG);
    run(game, world, 60);
    assert.equal(tileAt(world, at(5, 6)), BAG);
    assert.equal(whole(world, AT.counts + BAG), 1);
  });

  it('crushes the hunter that is below', () => {
    const { game, world } = mineWith(
      [
        [5, 4],
        [5, 5],
      ],
      [9, 7],
    );
    bring(game, world, HUNTER, 5.5, 5.5);
    run(game, world, 90);
    assert.equal(whole(world, AT.counts + HUNTER), 0);
  });

  it('crushes the player who stays there, and no one who goes by', () => {
    const under = mineWith([[5, 4]], [5, 5]);
    run(under.game, under.world, 90);
    assert.equal(whole(under.world, AT.lives), MINE.lives - 1);
    const past = mineWith([], [4, 4]);
    run(past.game, past.world, 90, PAD.right);
    assert.equal(whole(past.world, AT.lives), MINE.lives);
    assert.equal(tileAt(past.world, past.at(5, 4)), BAG);
  });

  it('is pushed along and never up', () => {
    const along = mineWith(
      [
        [6, 3],
        [7, 3],
      ],
      [4, 3],
    );
    run(along.game, along.world, 9, PAD.right);
    assert.equal(tileAt(along.world, along.at(5, 3)), NOTHING);
    const up = mineWith(
      [
        [5, 2],
        [5, 1],
      ],
      [5, 4],
    );
    run(up.game, up.world, 9, PAD.up);
    assert.equal(tileAt(up.world, up.at(5, 3)), BAG);
  });

  it('goes a cell in a look after the player, and no farther', () => {
    const row = [6, 7, 8].map((column) => [column, 3] as const);
    const { game, world, at } = mineWith(row, [9, 3], 'player');
    const columns: number[] = [];
    for (let n = 0; n < 120 && whole(world, AT.lives) === MINE.lives; n += 1) {
      tick(game, world, 0, TELL_NOBODY);
      const column = [5, 6, 7, 8, 9].find(
        (x) => tileAt(world, at(x, 3)) === BAG,
      );
      if (column !== undefined && column !== columns.at(-1))
        columns.push(column);
      if (column !== undefined) assert.ok(column <= 5 + n / LOOK);
    }
    assert.deepEqual(columns.slice(0, 4), [5, 6, 7, 8]);
    assert.equal(whole(world, AT.lives), MINE.lives - 1);
  });
});
