import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { taxToo } from './tax-too';

const OWED = { price: 20 };

describe('taxToo', () => {
  it('is the tax owed, for whoever has enough for both', () => {
    assert.equal(taxToo(OWED, 27, 7), 20);
    assert.equal(taxToo(OWED, 20, 0), 20);
  });

  it('is none where the price leaves too little for it', () => {
    assert.equal(taxToo(OWED, 26, 7), null);
    assert.equal(taxToo(OWED, 6, 7), null);
  });

  it('is none with a price beside which it is not worth a word', () => {
    assert.equal(taxToo(OWED, 5000, 100), 20);
    assert.equal(taxToo(OWED, 5000, 101), null);
  });

  it('is none where nothing is owed, or nobody is known to pay', () => {
    assert.equal(taxToo(null, 100, 7), null);
    assert.equal(taxToo(OWED, null, 7), null);
  });
});
