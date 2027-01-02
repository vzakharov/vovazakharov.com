import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isVowel, type Uttered } from '@/sound/shared/speech';

import { valley } from './accent';
import { spoken } from './line-for';

const said = (text: string): readonly Uttered[] =>
  spoken(text, 1, { accent: valley }).phones;

/** The vowel `text` leans on last. */
const leantOn = (text: string, phones = said(text)): Uttered => {
  const found = phones.findLast(({ stress }) => stress === true);
  if (found === undefined) throw new Error(`Nothing leant on in ${text}`);
  return found;
};

const shiftOf = (text: string) => leantOn(text).shift ?? [1, 1];

/** How long the `nth` vowel `text` leans on is drawn out. */
const long = (text: string, nth: number): number =>
  said(text).filter(({ stress }) => stress === true)[nth]?.long ?? 1;

const vowelsIn = (text: string): Uttered[] =>
  said(text).filter(({ phone }) => isVowel(phone));

/** How many vowels of `text` she only creaks. */
const creaky = (text: string): number =>
  vowelsIn(text).filter(({ creaks }) => creaks === true).length;

describe('valley', () => {
  it('leaves what is said as it is written', () => {
    const text = "I'm literally going to kick this door, okay?";
    assert.equal(spoken(text, 1, { accent: valley }).text, spoken(text).text);
    assert.equal(said(text).length, spoken(text).phones.length);
  });

  it('says the vowels of the back of the mouth at the front of it', () => {
    for (const word of ['shoe', 'rude', 'phone', 'so']) {
      assert.ok(shiftOf(word)[1] > 1.3, word);
    }
  });

  it('keeps them back before an l, and any vowel before an r', () => {
    for (const word of ['cool', 'whole', 'there']) {
      assert.deepEqual(shiftOf(word), [1, 1], word);
    }
  });

  it('opens her mouth for the short front ones, but not before a nasal', () => {
    for (const word of ['kick', 'next', 'bad']) {
      assert.ok(shiftOf(word)[0] > 1.1, word);
    }
    assert.ok(shiftOf("can't")[0] < 1);
  });

  it('has one vowel for caught and cot, and a long one in -ing', () => {
    assert.equal(leantOn('wall').phone, 'aa');
    assert.equal(leantOn('door').phone, 'ao');
    assert.deepEqual(
      said('waiting')
        .filter(({ phone }) => isVowel(phone))
        .map(({ phone }) => phone),
      ['ey', 'iy'],
    );
  });

  it('draws a word out where a phrase ends on it, and more than before a comma', () => {
    assert.equal(long('door wall', 0), 1);
    assert.ok(long('door, wall', 0) > 1.2);
    assert.ok(long('door. Wall', 0) > long('door, wall', 0));
  });

  it('creaks once a phrase is begun, but not on what she leans on or ends on', () => {
    assert.equal(creaky('Door'), 0);
    assert.equal(creaky('Door, door.'), 0);
    assert.equal(creaky('You open the door.'), vowelsIn('open the').length);
    assert.equal(
      creaky('You literally open the door.'),
      creaky('You open the door.'),
    );
    assert.equal(
      creaky('You open the door. You open the door.'),
      2 * creaky('You open the door.'),
    );
  });

  it('asks every phrase but the last, which is as its line has it', () => {
    const phones = said("It's a wall. It has one job.");
    const ends = phones.filter(({ ends: tune }) => tune !== undefined);
    assert.deepEqual(
      ends.map(({ phone, ends: tune }) => [phone, tune]),
      [['aa', 'rise']],
    );
    const { tune } = spoken('One job.', 1, { accent: valley, tune: 'creak' });
    assert.equal(tune, 'creak');
  });
});
