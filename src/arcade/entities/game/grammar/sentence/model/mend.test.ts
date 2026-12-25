import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';

import { compile } from '../../compile';
import { AIMS, type Genome } from '../../genes';
import { mended } from './mend';
import { readSentence } from './sentence';

const mendedFrom = (text: string, number = '1'): Genome | null =>
  mended(readSentence(text).said, rollsOf(number));

describe('mended', () => {
  it('leaves alone what fits together', () => {
    const text = 'gather by touch against hunters with bags as walk in solid';
    const { said } = readSentence(text);
    assert.deepEqual(mendedFrom(text), said);
  });

  it('takes out what does not, and leaves the rest', () => {
    const made = mendedFrom(
      'outplay by serve against hunters with dark as rail in open',
    );
    assert.equal(made?.aim, 'outplay');
    assert.deepEqual(made.chain, ['serve']);
    assert.ok(!made.twists.includes('dark'));
    assert.equal(made.control, 'rail');
  });

  it('has the dice say what is missing, the same dice the same', () => {
    const made = mendedFrom('hunt');
    assert.equal(made?.aim, 'hunt');
    assert.ok(made.chain.length > 0);
    assert.deepEqual(mendedFrom('hunt'), made);
  });

  it('makes a game of whatever genes are thrown together', () => {
    const links = ['row', 'shoot', 'touch', 'oust', 'serve', 'kindle'];
    const twists = ['dark', 'homing', 'flip', 'wrap', 'turning'];
    const ways = ['drop', 'rail', 'swing', 'ship as run'];
    let made = 0;
    let thrown = 0;
    for (const aim of AIMS) {
      for (const [nth, link] of links.entries()) {
        const odd = `${twists[nth % 5] ?? ''} and ${twists[(nth + 2) % 5] ?? ''}`;
        const text = `${aim} by ${link} with ${odd} as ${ways[nth % 4] ?? ''}`;
        const number = String(nth + 1);
        const genome = mendedFrom(text, number);
        thrown += 1;
        if (genome === null) continue;
        made += 1;
        assert.equal(genome.aim, aim, text);
        assert.notEqual(compile(genome, rollsOf(number)), null, text);
      }
    }
    assert.ok(made > thrown * 0.9, `${String(made)} of ${String(thrown)}`);
  });
});
