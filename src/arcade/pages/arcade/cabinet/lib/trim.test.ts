import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { trimOf } from './trim';

const FIRST = Array.from({ length: 60 }, (_, nth) => String(nth + 1));

describe('trimOf', () => {
  it('is the same for the same number', () => {
    for (const number of FIRST) {
      assert.deepEqual(trimOf(number), trimOf(number));
    }
  });

  it('is another for every number', () => {
    const arts = new Set(FIRST.map((number) => trimOf(number).style['--art']));
    assert.equal(arts.size, FIRST.length);
  });

  it('has a cap told apart from its ball', () => {
    for (const number of FIRST) {
      const { style } = trimOf(number);
      assert.notEqual(style['--ball'], style['--cap']);
    }
  });
});
