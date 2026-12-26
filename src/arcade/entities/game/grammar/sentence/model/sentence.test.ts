import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';

import { compile } from '../../compile';
import { complete, invent } from './invent';
import { readSentence, spell } from './sentence';

/** What comes of `aim` where burning pieces fall for it. */
const fallen = (aim: string) =>
  complete(readSentence(`${aim} by kindle by drop as drop`).said, rollsOf('1'));

describe('a sentence', () => {
  it('reads back as the genome it was spelled from', () => {
    for (let n = 1; n <= 200; n += 1) {
      const number = String(n);
      const genome = invent(rollsOf(number));
      if (genome === null) continue;
      const text = spell(genome, { number, heat: 0.6 });
      const reading = readSentence(text);
      assert.deepEqual(reading, {
        said: genome,
        unknown: [],
        number,
        heat: 0.6,
      });
      assert.deepEqual(complete(reading.said, rollsOf(number)), genome);
    }
  });

  it('is read whatever is between its words', () => {
    const { said, number } = readSentence(
      'Gather, by TOUCH; against the hunters with power, as glide in a maze. #42',
    );
    assert.deepEqual(said, {
      aim: 'gather',
      chain: ['touch'],
      perils: ['hunters'],
      twists: ['power'],
      control: 'glide',
      plan: 'maze',
    });
    assert.equal(number, '42');
  });

  it('tells a word of two parts by where it stands', () => {
    const { said } = readSentence('deliver by tilt against holes as tilt');
    assert.deepEqual(said.chain, ['tilt']);
    assert.equal(said.control, 'tilt');
  });

  it('leaves to the dice what it does not say, and nothing against or odd that it does not', () => {
    const { said } = readSentence('hunt');
    const { aim, chain, perils, twists, control } = said;
    assert.deepEqual(
      [aim, chain, perils, twists, control],
      ['hunt', [], [], [], null],
    );
    const genome = complete(said, rollsOf('5'));
    assert.ok('aim' in genome && compile(genome, rollsOf('5')) !== null);
  });

  it('is a whole game of the dice where it is a number alone', () => {
    assert.deepEqual(
      complete(readSentence('#17').said, rollsOf('17')),
      invent(rollsOf('17')),
    );
  });

  it('says which word cannot stand where it is, and which could', () => {
    const misfit = complete(readSentence('hunt by carry').said, rollsOf('1'));
    assert.ok('gene' in misfit);
    assert.equal(misfit.gene, 'carry');
    assert.ok(misfit.fits.includes('shoot'));
  });

  it('has solid ground dug, whatever is done in it', () => {
    for (const text of ['gather by touch', 'hunt by shoot', 'grow by trail']) {
      const { said } = readSentence(`${text} as walk in solid`);
      const genome = complete(said, rollsOf('1'));
      assert.ok('aim' in genome);
      const { board, kinds } = compile(genome, rollsOf('1')) ?? {};
      const ground = kinds?.[board?.wall ?? 0];
      assert.ok(ground?.form === 'tile' && ground.dug, text);
    }
  });

  it('keeps the words it does not know', () => {
    assert.deepEqual(readSentence('gather by sneezing').unknown, ['sneezing']);
  });

  it('knows no word of another script, and says so of signs alone', () => {
    for (const [text, unknown] of [
      ['#привет', ['привет']],
      ['gather, 你好!', ['你好']],
      ['🎲 #7', ['🎲']],
      ['?!', ['?!']],
      [' ', []],
      ['#7', []],
    ] as const) {
      assert.deepEqual(readSentence(text).unknown, unknown, text);
    }
  });

  it('keeps the lights on for whoever has a rival', () => {
    const { said } = readSentence('outplay by serve with dark as rail in open');
    const misfit = complete(said, rollsOf('1'));
    assert.ok('gene' in misfit);
    assert.equal(misfit.gene, 'dark');
  });

  it('has burning pieces fall only on what they leave nothing of', () => {
    assert.ok('aim' in fallen('gather'));
    for (const aim of ['turn', 'paint', 'trim']) {
      const misfit = fallen(aim);
      assert.ok('gene' in misfit, aim);
      assert.equal(misfit.gene, 'drop');
    }
  });

  it('has things come to the player only where some are loose, and no row to fill', () => {
    for (const [text, gene] of [
      ['gather by touch with homing as walk in open', 'homing'],
      ['hunt by row by drop with homing', 'homing'],
    ] as const) {
      const misfit = complete(readSentence(text).said, rollsOf('1'));
      assert.ok('gene' in misfit, text);
      assert.equal(misfit.gene, gene);
    }
    const { said } = readSentence('gather by touch with bags and homing');
    assert.ok('aim' in complete(said, rollsOf('1')));
  });
});
