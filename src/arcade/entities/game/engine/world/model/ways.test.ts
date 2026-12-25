import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { begin } from '../../play';
import { SCRAMBLE } from '../../races.test-kit';
import { columnOf, isShut, OFF, rowOf } from './board';
import { gameOf } from './game';
import { nearestTile, NO_WAY, onward, stepsTo } from './ways';
import { tileAt } from './world';

const game = gameOf(SCRAMBLE);
const world = begin(game, 3);
const isFree = (cell: number) => !isShut(game, tileAt(world, cell));
const cells = Array.from({ length: game.cells }, (_, cell) => cell);
const free = cells.filter((cell) => isFree(cell));
const [near = 0, far = 0] = [free[0], free.at(-1)];

describe('stepsTo', () => {
  it('is as many steps there as back, and none through a wall', () => {
    const steps = stepsTo(game, world, near);
    assert.equal(steps[near], 0);
    assert.equal(steps[far], stepsTo(game, world, far)[near]);
    assert.ok((steps[far] ?? NO_WAY) < NO_WAY);
    for (const cell of cells) {
      assert.equal(steps[cell] === NO_WAY, !isFree(cell));
    }
  });
});

describe('onward', () => {
  it('comes there in the end, in lines that go through no wall', () => {
    const steps = stepsTo(game, world, near);
    let at = far;
    for (let gone = 0; gone < game.cells && at !== near; gone += 1) {
      const next = onward(game, world, steps, at, 3);
      assert.ok((steps[next] ?? NO_WAY) < (steps[at] ?? NO_WAY));
      const [across, down] = [
        [columnOf(game, at), columnOf(game, next)],
        [rowOf(game, at), rowOf(game, next)],
      ].map((ends) => [Math.min(...ends), Math.max(...ends)] as const) as [
        readonly [number, number],
        readonly [number, number],
      ];
      for (let y = down[0]; y <= down[1]; y += 1) {
        for (let x = across[0]; x <= across[1]; x += 1) {
          assert.ok(isFree(y * game.wide + x));
        }
      }
      at = next;
    }
    assert.equal(at, near);
    assert.equal(onward(game, world, steps, near, 3), near);
  });
});

describe('nearestTile', () => {
  it('is where one stands on it, and nowhere where there is none', () => {
    assert.equal(nearestTile(game, world, near, tileAt(world, near)), near);
    assert.equal(nearestTile(game, world, near, 9), OFF);
  });
});
