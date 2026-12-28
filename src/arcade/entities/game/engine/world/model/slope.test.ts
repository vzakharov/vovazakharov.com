import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Design, Pull } from '../../../design';
import { WELL, WELLS } from '../../../design/index.test-only';
import { OFF } from './board';
import { gameOf } from './game';
import { firstTurn } from './levels';
import { heightOf, keptDown, lowerOf, stepOf, turnSlope } from './slope';
import {
  AT,
  blankWorld,
  PLAYER,
  setReal,
  whole,
  type World,
  X,
  Y,
} from './world';

function placeTo(pull: Pull, design: Design = WELL) {
  const game = gameOf({ ...design, laws: { ...design.laws, pull } });
  const world = blankWorld();
  world.whole[AT.down] = firstTurn(pull);
  return { game, world, at: (x: number, y: number) => y * game.wide + x };
}

/** The cells that whatever is let go in `cell` falls through. */
function fallFrom(
  game: ReturnType<typeof gameOf>,
  world: World,
  cell: number,
): number[] {
  const next = lowerOf(game, world, cell);
  return next === OFF ? [cell] : [cell, ...fallFrom(game, world, next)];
}

describe('a slope', () => {
  it('has what is loose go down to the lowest there is, never up and never past a level', () => {
    for (const design of [WELL, ...Object.values(WELLS)]) {
      const { game, world } = placeTo(design.laws.pull, design);
      for (let cell = 0; cell < game.cells; cell += 1) {
        const heights = fallFrom(game, world, cell).map((one) =>
          heightOf(game, world, one),
        );
        for (const [nth, height] of heights.slice(1).entries()) {
          const gone = (heights[nth] ?? 0) - height;
          // Off the corner of a ring there is a cell beside it before one below.
          assert.ok(gone === 1 || gone === 0, heights.join(' '));
        }
        assert.equal(heights.at(-1), 0);
      }
    }
  });

  it('goes to the player wherever they are, and stops there', () => {
    const { game, world, at } = placeTo('player');
    setReal(world, PLAYER, X, 6.5);
    setReal(world, PLAYER, Y, 4.5);
    assert.equal(lowerOf(game, world, at(2, 4)), at(3, 4));
    assert.equal(lowerOf(game, world, at(6, 9)), at(6, 8));
    assert.equal(lowerOf(game, world, at(6, 4)), OFF);
    setReal(world, PLAYER, X, 1.5);
    assert.equal(lowerOf(game, world, at(3, 4)), at(2, 4));
  });

  it('keeps a piece on its way until it is level with the middle', () => {
    const { game, world } = placeTo('centre', WELLS.centre);
    const right = 3;
    assert.deepEqual(stepOf(right), [1, 0]);
    // Farther off up and down than across, which would have it turn.
    assert.equal(keptDown(game, world, 5.5, 1.5, right), right);
    assert.equal(keptDown(game, world, 8.5, 1.5, right), 0);
  });

  it('turns by a quarter, or over where it goes to a point', () => {
    for (const [pull, turned] of [
      ['down', [1, 2, 3, 0]],
      ['centre', [2, 0]],
      ['out', [0, 2]],
    ] as const) {
      const { game, world } = placeTo(pull);
      for (const quarter of turned) {
        turnSlope(game, world, 1);
        assert.equal(whole(world, AT.down), quarter);
      }
    }
  });
});
