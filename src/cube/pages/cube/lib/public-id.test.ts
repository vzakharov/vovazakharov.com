import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { base64url } from '@/cube/shared/backend-protocol';

import { sayable, shownId } from './public-id';

describe('sayable', () => {
  it('says a number as dahnencode does', () => {
    // Its README's own example.
    assert.equal(sayable(1_234_567_890), 'fam-rufyup');
  });

  it('keeps three syllables for the first number and the last', () => {
    assert.equal(sayable(0), 'bab-babbab');
    assert.equal(sayable(2000 ** 3 - 1), 'zuz-zuzzuz');
  });
});

describe('shownId', () => {
  it('is three syllables for any public ID', () => {
    for (let fill = 0; fill < 256; fill += 5) {
      const name = shownId(base64url(new Uint8Array(32).fill(fill)));
      assert.match(
        name,
        /^[^\Waeiou][aeiou][^\Waeiou]-(?:[^\Waeiou][aeiou][^\Waeiou]){2}$/,
      );
    }
  });

  it('tells IDs apart that differ in case alone', () => {
    assert.notEqual(shownId('a'.repeat(43)), shownId(`A${'a'.repeat(42)}`));
  });
});
