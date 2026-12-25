import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Subject } from '../model/noun';
import { fill } from './fill';

const LAMP: Subject = {
  one: 'LAMP',
  many: 'LAMPS',
  figure: 'lamp',
  mass: false,
  pronoun: 'IT',
  sole: false,
};
const RUST: Subject = { ...LAMP, one: 'RUST', many: 'RUST', mass: true };
const WIDOW: Subject = {
  ...LAMP,
  one: 'WIDOW',
  many: 'WIDOWS',
  pronoun: 'SHE',
  sole: true,
};
const slots = { L: [LAMP], R: [RUST], W: [WIDOW], X: [LAMP, RUST], n: 3 };

const said = (pattern: string): string =>
  fill(pattern, { ...slots, you: 'YOU', do: 'PUT OUT' }, 'plain');

describe('fill', () => {
  it('has a verb agree with one, with many and with a stuff', () => {
    assert.equal(said('{L:BURN}.'), 'LAMPS BURN.');
    assert.equal(said('{L.a:BURN}.'), 'A LAMP BURNS.');
    assert.equal(said('{R:SPREAD}.'), 'RUST SPREADS.');
    assert.equal(said('{W:BE} IN.'), 'THE WIDOW IS IN.');
    assert.equal(said('{X:BE} HERE.'), 'LAMPS AND RUST ARE HERE.');
    assert.equal(said('{you:BE} HERE.'), 'YOU ARE HERE.');
  });

  it('says a thing again by its pronoun, inside the verb where that is two words', () => {
    assert.equal(
      said('TOUCH {L.a} TO {do} {L.same}.'),
      'TOUCH A LAMP TO PUT IT OUT.',
    );
    assert.equal(said('{do} {L.it}.'), 'PUT THEM OUT.');
    assert.equal(said('{do} YOU.'), 'PUT YOU OUT.');
    assert.equal(said('FOLLOW {W.it}.'), 'FOLLOW HER.');
    assert.equal(said('{L.a} HAS OIL IN IT.'), 'A LAMP HAS OIL IN IT.');
  });

  it('counts a stuff in squares', () => {
    assert.equal(
      said('{n} {R.units}, {n} {L.units}'),
      '3 SQUARES OF RUST, 3 LAMPS',
    );
    assert.equal(said('{R.over}. {L.over}.'), 'TOO MUCH RUST. TOO MANY LAMPS.');
  });

  it('minds neither articles nor plurals where it is eager', () => {
    assert.equal(
      fill('TOUCH THE EDGE AND {L:BURN} {W.the}.', slots, 'eager'),
      'TOUCH EDGE AND LAMP BURN WIDOW.',
    );
  });

  it('will not say what it has nothing for', () => {
    assert.throws(() => said('{Q}'));
    assert.throws(() => said('{L.whatever}'));
  });
});
