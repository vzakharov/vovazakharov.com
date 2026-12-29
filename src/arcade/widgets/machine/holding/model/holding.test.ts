import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { holdingOf } from './holding';

describe('holdingOf', () => {
  it('gives a whole machine for a number whose board is long and vast', () => {
    for (const number of ['2432', '2506']) {
      const holding = holdingOf(number);
      assert.ok('game' in holding, number);
      assert.match(holding.text, / with long and vast .* #\d+$/);
      // What it is spelled as is the same machine.
      const again = holdingOf(holding.text);
      assert.ok('game' in again, holding.text);
      assert.deepEqual(again.design, holding.design);
    }
  });
});
