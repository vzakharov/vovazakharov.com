import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { sayable } from './sayable';

describe('sayable', () => {
  it('says a number as dahnencode does', () => {
    // Its README's own example.
    assert.equal(sayable(1_234_567_890n), 'fam-rufyup');
  });

  it('takes the syllables a number needs, or as many as asked', () => {
    assert.equal(sayable(0n), 'bab');
    assert.equal(sayable(1999n), 'zuz');
    assert.equal(sayable(2000n), 'bacbab');
    assert.equal(sayable(0n, 3), 'bab-babbab');
    assert.equal(sayable(2000n ** 3n - 1n, 3), 'zuz-zuzzuz');
    assert.equal(sayable(2000n ** 3n), 'bacbab-babbab');
  });
});
