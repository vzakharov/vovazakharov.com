import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PAD } from '@/arcade/shared/pad';

import { NOTHING, YOU } from '../../../design';
import { WELL, WELLS } from '../../../design/index.test-only';
import { tick } from '../../play';
import { fumble } from '../../play/index.test-only';
import { begin, bodiesSeen } from '../../round';
import {
  AT,
  gameOf,
  lay,
  TELL_NOBODY,
  tileAt,
  whole,
  type World,
} from '../../world';

const LAID = 3;
const game = gameOf(WELL);

const pieceIn = (world: World, { wide } = game): number[] =>
  bodiesSeen(world)
    .filter(({ kind }) => kind === YOU)
    .map(({ x, y }) => Math.floor(y) * wide + Math.floor(x));

describe('a piece', () => {
  for (const [name, design] of Object.entries({ down: WELL, ...WELLS })) {
    it(`lies over nothing and in no wall, however it is pushed and turned: ${name}`, () => {
      const well = gameOf(design);
      const world = begin(well, 5);
      for (let n = 0; n < 2000; n += 1) {
        fumble(well, world, 1, n);
        const cells = pieceIn(world, well);
        assert.ok(cells.length === 4 || whole(world, AT.away) > 0);
        assert.equal(new Set(cells).size, cells.length);
        for (const cell of cells) assert.equal(tileAt(world, cell), NOTHING);
      }
    });
  }

  it('comes in from every side by turns where down is to the middle', () => {
    const well = gameOf(WELLS.centre);
    const world = begin(well, 5);
    const ways = new Set<number>();
    for (let n = 0; n < 900; n += 1) {
      tick(well, world, 0, TELL_NOBODY);
      ways.add(whole(world, AT.way));
    }
    assert.deepEqual(
      [...ways].toSorted((one, other) => one - other),
      [0, 1, 2, 3],
    );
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
