import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { chartOf } from './chart';
import { mazeDoored } from './doorway';
import { eastKind, type WallKind } from './doorways';
import { firstPortal } from './hint';
import { maze } from './maze';
import { planted } from './planted';
import type { Room } from './room';

const rolled = maze(planted.seed);
const walls = mazeDoored(rolled);

/** The first room of floor `n`'s top row whose east wall is of `kind`. */
function eastOf(n: number, kind: WallKind): Room {
  for (let x = 0n; x < 1n << BigInt(n - 1); x += 1n) {
    if (eastKind(rolled, n, x, 0n) === kind) return { n, x, y: 0n };
  }
  throw new Error(`No ${kind} along floor ${String(n)}'s top row`);
}

describe('a room as its map shows it', () => {
  it('draws a portal as a door, from either side', () => {
    const { n, x, y, isEast } = firstPortal(rolled).wall;
    const before = chartOf(walls, { n, x, y });
    const after = chartOf(
      walls,
      isEast ? { n, x: x + 1n, y } : { n, x, y: y + 1n },
    );
    assert.equal(before.sides[isEast ? 0 : 1], 'door');
    assert.equal(after.sides[isEast ? 2 : 3], 'door');
  });

  it('draws a door as a door, a gap and a passage as open', () => {
    assert.equal(chartOf(walls, eastOf(9, 'door')).sides[0], 'door');
    assert.equal(chartOf(walls, eastOf(9, 'gap')).sides[0], 'open');
    assert.equal(chartOf(walls, eastOf(9, 'passage')).sides[0], 'open');
    assert.equal(chartOf(walls, eastOf(9, 'wall')).sides[0], 'wall');
  });

  it('closes the floor’s edge, floor 1’s way out aside', () => {
    const [, , west, north] = chartOf(walls, { n: 9, x: 0n, y: 0n }).sides;
    assert.deepEqual([west, north], ['wall', 'wall']);
    const first = chartOf(walls, { n: 1, x: 0n, y: 0n }).sides;
    assert.equal(first.filter((side) => side === 'door').length, 1);
    assert.equal(first.filter((side) => side === 'wall').length, 3);
  });
});
