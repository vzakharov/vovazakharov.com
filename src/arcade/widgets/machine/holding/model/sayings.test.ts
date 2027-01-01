import assert from 'node:assert/strict';
import { it } from 'node:test';

import { holdingOf } from './holding';
import { titleSaid } from './sayings';

it('is the title the machine has, whether told a number or a sentence', () => {
  for (const text of ['418', 'hunt by shoot as rail in open #3']) {
    const holding = holdingOf(text);
    assert.ok('words' in holding, text);
    assert.equal(titleSaid(text), holding.words.title);
  }
});

it('is none where the sentence says no game', () => {
  assert.equal(titleSaid('hunt by gossip as rail in open #3'), null);
});
