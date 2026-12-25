import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { shutOf } from './chart';
import { EXIT, mazeDoored } from './doorway';
import type { WallKind } from './doorways';
import { firstPortal } from './hint';
import { maze } from './maze';
import { planted } from './planted';
import type { DoorWall } from './wall-frame';
import { eastKind } from './wall-kinds';

const rolled = maze(planted.seed);
const walls = mazeDoored(rolled);

/** The first east wall along floor `n`'s top row of `kind`. */
function eastOf(n: number, kind: WallKind): DoorWall {
  for (let x = 0n; x < 1n << BigInt(n - 1); x += 1n) {
    if (eastKind(rolled, n, x, 0n) === kind) {
      return { n, x, y: 0n, isEast: true };
    }
  }
  throw new Error(`No ${kind} along floor ${String(n)}'s top row`);
}

describe('a wall as its map shows it', () => {
  it('draws a portal as a door', () => {
    const { n, x, y, isEast } = firstPortal(rolled).wall;
    assert.equal(shutOf(walls, { n, x, y, isEast }), 'door');
  });

  it('draws a door as a door, a wall as a wall, a gap and a passage as nothing', () => {
    assert.equal(shutOf(walls, eastOf(9, 'door')), 'door');
    assert.equal(shutOf(walls, eastOf(9, 'wall')), 'wall');
    assert.equal(shutOf(walls, eastOf(9, 'gap')), null);
    assert.equal(shutOf(walls, eastOf(9, 'passage')), null);
  });

  it('closes the floor’s edge, floor 1’s way out a door', () => {
    assert.equal(shutOf(walls, { n: 9, x: -1n, y: 0n, isEast: true }), 'wall');
    assert.equal(shutOf(walls, { n: 9, x: 0n, y: -1n, isEast: false }), 'wall');
    assert.equal(shutOf(walls, EXIT.wall), 'door');
  });
});
