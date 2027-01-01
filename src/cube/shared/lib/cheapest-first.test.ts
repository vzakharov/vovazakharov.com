import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mulberry32 } from '@/kernel/shared/lib/mulberry32';

import { CheapestFirst } from './cheapest-first';

describe('CheapestFirst', () => {
  it('hands out the cheapest of what it holds at any time', () => {
    const random = mulberry32(7);
    const open = new CheapestFirst<{ cost: number }>();
    const held: number[] = [];
    for (let nth = 0; nth < 2000; nth += 1) {
      if (random() < 0.6) {
        const cost = Math.floor(random() * 50);
        open.add({ cost });
        held.push(cost);
      } else {
        held.sort((a, b) => a - b);
        assert.equal(open.take()?.cost, held.shift());
      }
    }
  });

  it('hands out nothing once it is empty', () => {
    const open = new CheapestFirst<{ cost: number }>();
    open.add({ cost: 1 });
    open.take();
    assert.equal(open.take(), null);
  });
});
