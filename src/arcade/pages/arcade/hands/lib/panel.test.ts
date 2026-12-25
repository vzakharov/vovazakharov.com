import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PAD } from '@/arcade/entities/game';

import { leaning, pushed } from './panel';

describe('pushed', () => {
  it('is still near the middle', () => {
    assert.equal(pushed(0.05, -0.08), 0);
  });

  it('goes eight ways', () => {
    assert.equal(pushed(0.4, 0.05), PAD.right);
    assert.equal(pushed(-0.3, -0.3), PAD.left | PAD.up);
    assert.equal(pushed(0.02, 0.5), PAD.down);
  });
});

describe('leaning', () => {
  it('says which way the stick leans', () => {
    assert.deepEqual(leaning(PAD.left | PAD.down | PAD.button), [-1, 1]);
    assert.deepEqual(leaning(PAD.left | PAD.right), [0, 0]);
  });
});
