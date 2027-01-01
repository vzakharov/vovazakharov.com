import assert from 'node:assert/strict';
import { it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';

import { SIDES } from '../../../design';
import { packBy } from './pack';

const PACKS = Array.from({ length: 500 }, (_, n) => packBy(rollsOf(String(n))));

it('always has somebody go for whoever keeps still', () => {
  for (const { sides, waves } of PACKS) {
    assert.ok(sides[0] === 'at' || waves !== null, sides.join(' '));
  }
});

it('has each of its sides once, and forgets them only nearer than they are', () => {
  for (const { sides, standoff, pounce } of PACKS) {
    assert.equal(new Set(sides).size, sides.length);
    assert.ok(pounce < standoff);
  }
});

it('comes from every side there is, now in waves and now not', () => {
  for (const side of SIDES) {
    const isFirst = PACKS.some(({ sides }) => sides[0] === side);
    assert.equal(isFirst, side !== 'across', side);
    assert.ok(
      PACKS.some(({ sides }) => sides.includes(side)),
      side,
    );
  }
  assert.equal(new Set(PACKS.map(({ waves }) => waves === null)).size, 2);
});
