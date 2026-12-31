import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Bubble } from '../../../others';
import { bubbleTold } from './bubble-told';

const bubbleBy = (badge: string): Bubble => ({
  room: { n: 9, x: 5n, y: 5n },
  at: [0.5, 0.4, 0.5],
  above: [0.5, 0.45, 0.5],
  reach: 0.05,
  badge,
});

const [ANNA, BORIS] = [bubbleBy('Ro Tik'), bubbleBy('Lor Tadwen')];

describe('bubbleTold', () => {
  it('has the words over the first bubble for as long as it is up and looked at', () => {
    const under = bubbleTold();
    assert.ok(under(ANNA, [ANNA, BORIS], 5));
    assert.ok(!under(BORIS, [ANNA, BORIS], 1));
    assert.ok(!under(null, [ANNA, BORIS], 1));
    assert.ok(under(ANNA, [ANNA, BORIS], 1));
  });

  it('has them over no other once they have been up long enough to read', () => {
    const under = bubbleTold();
    assert.ok(under(ANNA, [ANNA], 5));
    assert.ok(!under(null, [], 1));
    assert.ok(!under(BORIS, [BORIS], 1));
    assert.ok(!under(ANNA, [ANNA], 1));
  });

  it('has them over the next where the first was gone too soon', () => {
    const under = bubbleTold();
    assert.ok(under(ANNA, [ANNA], 1));
    assert.ok(!under(null, [], 1));
    assert.ok(under(BORIS, [BORIS], 1));
  });
});
