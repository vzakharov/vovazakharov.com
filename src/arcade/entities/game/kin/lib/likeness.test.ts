import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Genome } from '../../grammar';
import { likenessOf } from './likeness';

const DIGGER: Genome = {
  aim: 'gather',
  chain: ['touch'],
  perils: ['hunters'],
  twists: ['bags'],
  control: 'walk',
  plan: 'solid',
};

describe('likenessOf', () => {
  it('is 1 for a game and itself, and 0 for two that share nothing', () => {
    assert.equal(likenessOf(DIGGER, DIGGER), 1);
    const other: Genome = {
      aim: 'hunt',
      chain: ['shoot'],
      perils: ['marchers'],
      twists: [],
      control: 'rail',
      plan: 'open',
    };
    assert.equal(likenessOf(DIGGER, other), 0);
  });

  it('is the same from either side', () => {
    const other: Genome = { ...DIGGER, chain: ['shoot'], perils: [] };
    assert.equal(likenessOf(DIGGER, other), likenessOf(other, DIGGER));
  });

  it('goes down more for another aim than for another place', () => {
    const elsewhere = likenessOf(DIGGER, { ...DIGGER, plan: 'open' });
    const forElse = likenessOf(DIGGER, { ...DIGGER, aim: 'hunt' });
    assert.ok(forElse < elsewhere && elsewhere < 1);
  });
});
