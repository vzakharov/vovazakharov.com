import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { drawsFar, drawsNear, treesShown } from './trees-shown';

describe('treesShown', () => {
  it('draws all of them unless the URL asks', () => {
    assert.equal(treesShown(''), 'all');
    assert.equal(treesShown('?play&clouds=4'), 'all');
  });

  it('takes what the URL asks', () => {
    assert.equal(treesShown('?trees=near'), 'near');
    assert.equal(treesShown('?play&trees=none'), 'none');
  });

  it('refuses what it cannot draw', () => {
    assert.throws(() => treesShown('?trees=some'));
    assert.throws(() => treesShown('?trees='));
  });
});

describe('drawsNear and drawsFar', () => {
  it('split the four between the two draws', () => {
    const split = (['all', 'near', 'far', 'none'] as const).map((shown) => [
      drawsNear(shown),
      drawsFar(shown),
    ]);
    assert.deepEqual(split, [
      [true, true],
      [true, false],
      [false, true],
      [false, false],
    ]);
  });
});
