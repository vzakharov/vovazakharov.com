import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { NOTHING, YOU } from '../../design';
import { WELL } from '../designs.test-kit';
import { fumble } from '../fumble.test-kit';
import { begin } from './begin';
import { lay } from './board';
import { gameOf, TELL_NOBODY } from './game';
import { PAD } from './input';
import { bodiesSeen } from './seen';
import { tick } from './tick';
import { AT, tileAt, whole, type World } from './world';

const LAID = 3;
const game = gameOf(WELL);

const pieceIn = (world: World): number[] =>
  bodiesSeen(world)
    .filter(({ kind }) => kind === YOU)
    .map(({ x, y }) => Math.floor(y) * game.wide + Math.floor(x));

describe('a piece', () => {
  it('lies over nothing and in no wall, however it is pushed and turned', () => {
    const world = begin(game, 5);
    for (let n = 0; n < 3000; n += 1) {
      fumble(game, world, 1, n);
      const cells = pieceIn(world);
      assert.ok(cells.length === 4 || whole(world, AT.away) > 0);
      assert.equal(new Set(cells).size, cells.length);
      for (const cell of cells) assert.equal(tileAt(world, cell), NOTHING);
    }
  });

  it('is laid where it comes to rest, and the next one comes in at the top', () => {
    const world = begin(game, 5);
    let last = pieceIn(world);
    for (let n = 0; n < 200 && whole(world, AT.counts + LAID) === 0; n += 1) {
      last = pieceIn(world);
      tick(game, world, PAD.down, TELL_NOBODY);
    }
    for (const cell of last) assert.equal(tileAt(world, cell), LAID);
    assert.ok(Math.min(...pieceIn(world)) < game.wide * 3);
  });

  it('is turned by a push and not by holding on', () => {
    const world = begin(game, 5);
    tick(game, world, PAD.up, TELL_NOBODY);
    const turned = whole(world, AT.form);
    assert.equal(turned % 4, 1);
    for (let n = 0; n < 9; n += 1) tick(game, world, PAD.up, TELL_NOBODY);
    assert.equal(whole(world, AT.form), turned);
  });

  it('costs a life where there is no room for it, and has some made', () => {
    const world = begin(game, 5);
    for (let row = 3; row < game.tall - 1; row += 1) {
      for (let column = 1; column < game.wide - 2; column += 1) {
        const cell = row * game.wide + column;
        if (tileAt(world, cell) === NOTHING) lay(game, world, cell, LAID);
      }
    }
    const { lives } = WELL;
    for (let n = 0; n < 300 && whole(world, AT.lives) === lives; n += 1) {
      tick(game, world, 0, TELL_NOBODY);
    }
    assert.equal(whole(world, AT.lives), lives - 1);
    assert.equal(tileAt(world, game.wide * 4 + 3), NOTHING);
  });
});
