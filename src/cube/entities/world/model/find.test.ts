import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MATCHBOX_HOLDS } from '@/cube/shared/backend-protocol';

import { type Find, pocketed, purchaseOf } from './find';
import { priceOf } from './price';

const loose = (matches: number): Find => ({
  room: { n: 9, x: 1n, y: 2n },
  at: [0.5, 0, 0.5],
  yaw: 0,
  as: 'matches',
  matches,
});
const box = (room: string, matches: number) => ({ room, matches });

describe('purchaseOf', () => {
  it('takes six matches more for a matchbox than for as many loose ones', () => {
    assert.equal(priceOf(...purchaseOf(loose(4), 4)), 5 * 4);
    const find: Find = { ...loose(4), as: 'matchbox' };
    assert.equal(priceOf(...purchaseOf(find, 4)), 5 * (6 + 4));
    assert.equal(priceOf(...purchaseOf({ ...find, isWelcome: true }, 4)), 0);
  });
});

describe('pocketed', () => {
  it('has a matchbox join the others last, known by its room', () => {
    const find: Find = { ...loose(4), as: 'matchbox' };
    assert.deepEqual(pocketed([box('9/0/0', 0)], find), {
      matchboxes: [box('9/0/0', 0), box('9/1/2', 4)],
      gained: 4,
    });
  });

  it('fills the first box with matches and room before an empty one', () => {
    const boxes = [
      box('9/0/0', 0),
      box('9/0/1', MATCHBOX_HOLDS),
      box('9/0/2', 1),
      box('9/0/3', 1),
    ];
    assert.deepEqual(pocketed(boxes, loose(2)), {
      matchboxes: [...boxes.slice(0, 2), box('9/0/2', 3), box('9/0/3', 1)],
      gained: 2,
    });
  });

  it('refills an empty box once the others are full, and has it follow them', () => {
    const [first, second] = [box('9/0/0', 0), box('9/0/1', 0)];
    // A box with more in it than it holds is full too.
    const full = [
      box('9/0/2', MATCHBOX_HOLDS),
      box('9/0/3', MATCHBOX_HOLDS + 1),
    ];
    assert.deepEqual(pocketed([first, second, ...full], loose(1)), {
      matchboxes: [...full, box('9/0/0', 1), second],
      gained: 1,
    });
    assert.equal(pocketed(full, loose(1)), 'full');
  });

  it('takes no more than fit, and none without a box or with every one full', () => {
    assert.deepEqual(pocketed([box('9/0/0', MATCHBOX_HOLDS - 1)], loose(3)), {
      matchboxes: [box('9/0/0', MATCHBOX_HOLDS)],
      gained: 1,
    });
    assert.equal(pocketed([], loose(1)), 'no-box');
    assert.equal(pocketed([box('9/0/0', MATCHBOX_HOLDS)], loose(1)), 'full');
  });
});
