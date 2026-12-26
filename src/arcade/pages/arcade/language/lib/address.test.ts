import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';
import { invent, readScript, spell, spellScript } from '@/arcade/entities/game';

import { CLASSICS } from '../config/classics';
import { scriptOf, withAnother } from './acts';
import { addressOf, FARTHEST, placeAt } from './address';

/** What a text says, however it is spelled. */
const said = (text: string) => readScript(text);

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

function readsBack(text: string): void {
  const place = placeAt(`#${addressOf({ text })}`);
  assert.ok(place !== null && 'text' in place, text);
  assert.deepEqual(said(place.text), said(text));
}

describe('the address of a game', () => {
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

  it('carries acts, and what is behind a door', () => {
    for (const text of [
      'gather by enter (gather by touch as walk in open) against patrols as walk in maze #1',
      'gather by enter (hunt by shoot against hunters as float in open heat 0.7) against patrols as run in ledges heat 0.9 #12',
      'gather by touch as walk in maze then hunt by shoot as float in open heat 2 #5',
      'gather by enter (hunt by enter (gather by touch as walk in open heat 1.05) as walk in open) as walk in maze heat 1.5 then hunt by shoot as float in open #7',
    ]) {
      readsBack(text);
    }
  });

  it('carries every digit of a number as long as the cube has', () => {
    const number = '907199254740993'.repeat(4).slice(0, 48);
    for (const text of [
      `gather by touch as walk in maze #${number}`,
      `gather by touch as walk in maze #${number} heat 0.6`,
      `gather by enter (hunt by shoot as float in open) as walk in maze heat 1.2 #${number}`,
    ]) {
      readsBack(text);
      assert.ok(addressOf({ text }).includes(number));
    }
  });

  it('carries whatever the dice write', () => {
    for (let n = 1; n <= 20; n += 1) {
      const thrown = `anything heat 1.35 then hunt by shoot heat 2 #${String(n)}`;
      const script = scriptOf(thrown);
      assert.ok(script !== null, thrown);
      readsBack(spellScript(withAnother(script)));
      readsBack(spellScript(script));
    }
  });

  it('is of nothing but what a link may hold', () => {
    const text =
      'gather by enter (gather by touch as walk in open heat 0.8) as walk in maze then hunt by shoot as float in open heat 1.2 #12';
    assert.equal(
      addressOf({ text }),
      '12-gather-by-enter(gather-by-touch-as-walk-in-open-heat-0-8)as-walk-in-maze-then-hunt-by-shoot-as-float-in-open-heat-1-2',
    );
  });
});
