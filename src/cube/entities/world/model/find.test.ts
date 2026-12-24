import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MATCHBOX_HOLDS } from '@/cube/shared/backend-protocol';

import { chargeFor, type Find, pocketed } from './find';

const loose = (matches: number): Find => ({
  room: { n: 9, x: 1n, y: 2n },
  at: [0.5, 0, 0.5],
  yaw: 0,
  as: 'matches',
  matches,
});
const box = (room: string, matches: number) => ({ room, matches });

describe('chargeFor', () => {
  it('takes six matches more for a matchbox than for as many loose ones', () => {
    assert.equal(chargeFor(loose(4), 4), 5 * 4);
    const find: Find = { ...loose(4), as: 'matchbox' };
    assert.equal(chargeFor(find, 4), 5 * (6 + 4));
    assert.equal(chargeFor({ ...find, isWelcome: true }, 4), 0);
  });
});

describe('pocketed', () => {
  it('has a matchbox join the others last, known by its room', () => {
    const find: Find = { ...loose(4), as: 'matchbox' };
    assert.deepEqual(pocketed([box('9/0/0', 40)], find), {
      matchboxes: [box('9/0/0', 40), box('9/1/2', 4)],
      gained: 4,
    });
  });

  it('puts loose matches in the box in hand, or else the first with room', () => {
    const boxes = [box('9/0/0', 40), box('9/0/1', 1), box('9/0/2', 0)];
    const into = (inHand?: string) => {
      const got = pocketed(boxes, loose(2), inHand);
      assert.ok(typeof got === 'object');
      assert.equal(got.gained, 2);
      return got.matchboxes.map(({ matches }) => matches);
    };
    assert.deepEqual(into('9/0/2'), [40, 1, 2]);
    assert.deepEqual(into('9/0/0'), [40, 3, 0]);
    assert.deepEqual(into(), [40, 3, 0]);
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
