import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pluralOf, withArticle } from './nouns';

describe('pluralOf', () => {
  it('knows the regular ones by their last letters', () => {
    assert.deepEqual(
      ['MOTH', 'BUS', 'BEACH', 'PONY', 'KEY', 'CUP OF TEA'].map((one) =>
        pluralOf(one),
      ),
      ['MOTHS', 'BUSES', 'BEACHES', 'PONIES', 'KEYS', 'CUPS OF TEA'],
    );
  });
});

describe('withArticle', () => {
  it('goes by how a word begins', () => {
    assert.deepEqual(
      ['MOTH', 'EGG', 'UMBRELLA'].map((one) => withArticle(one)),
      ['A MOTH', 'AN EGG', 'AN UMBRELLA'],
    );
  });
});
