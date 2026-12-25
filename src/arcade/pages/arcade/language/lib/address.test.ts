import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';
import { invent, readSentence, spell } from '@/arcade/entities/game';

import { CLASSICS } from '../config/classics';
import { addressOf, FARTHEST, placeAt } from './address';

/** What a sentence says, however it is spelled. */
const said = (text: string) => readSentence(text);

describe('the address of a machine', () => {
  it('is its number', () => {
    for (const nth of [1, 7, 48_213, FARTHEST]) {
      assert.equal(addressOf({ nth }), String(nth));
      assert.deepEqual(placeAt(`#${String(nth)}`), { nth });
    }
  });

  it('is nowhere for a number no machine has', () => {
    for (const hash of ['', '#', '#0', `#${String(FARTHEST + 1)}`, '#%']) {
      assert.equal(placeAt(hash), null);
    }
  });
});

describe('the address of a game', () => {
  const readsBack = (text: string): void => {
    const place = placeAt(`#${addressOf({ text })}`);
    assert.ok(place !== null && 'text' in place, text);
    assert.deepEqual(said(place.text), said(text));
  };

  it('reads back as its sentence', () => {
    for (const { text } of CLASSICS) readsBack(text);
    for (let n = 1; n <= 60; n += 1) {
      const number = String(n);
      const genome = invent(rollsOf(number));
      if (genome === null) continue;
      for (const heat of [1, 2, 0.6, 1.48]) {
        readsBack(spell(genome, { number, heat }));
      }
    }
  });

  it('is spelled with dashes alone', () => {
    const text = 'hunt by shoot against marchers as rail in open #7 heat 0.6';
    assert.equal(
      addressOf({ text }),
      'hunt-by-shoot-against-marchers-as-rail-in-open-7-heat-0-6',
    );
  });
});
