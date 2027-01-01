import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rungFor, rungsOf, servedPicture, WHOLE } from './ladder.ts';

describe('rungFor', () => {
  it('takes the smallest size that covers the need', () => {
    assert.equal(rungFor({ width: 960 }, 10), 80);
    assert.equal(rungFor({ width: 960 }, 80), 80);
    assert.equal(rungFor({ width: 960 }, 81), 160);
  });

  it('takes the picture whole past the widest, however much is asked', () => {
    assert.equal(rungFor({ width: 960 }, 641), WHOLE);
    assert.equal(rungFor({ width: 960 }, Infinity), WHOLE);
  });

  it('never asks for a size wider than the picture', () => {
    assert.deepEqual(rungsOf({ width: 160 }), [80, WHOLE]);
    assert.equal(rungFor({ width: 160 }, 100), WHOLE);
    assert.equal(rungFor({ width: 60 }, 10), WHOLE);
  });
});

describe('servedPicture', () => {
  it('serves each size from a folder of its own, the whole from the item\'s', () => {
    assert.equal(servedPicture('images/a.webp', 320), 'images-320/a.webp');
    assert.equal(servedPicture('images/a.webp', WHOLE), 'images/a.webp');
  });
});
