import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { named, syllabled } from './name';
import { isVowel } from './phone';
import { FRAME_SECONDS, trackOf } from './track';
import { callerOf } from './voice';

const CONSONANTS = 'b c d f g h k l m n p q r s t v w x y z'.split(' ');
const MIDDLES = 'a e i o u'.split(' ');
const SYLLABLES = CONSONANTS.flatMap((onset) =>
  MIDDLES.flatMap((vowel) => CONSONANTS.map((coda) => onset + vowel + coda)),
);

/** Seconds of a name at an unhurried pace, and of the hush around a line. */
const LASTS = 1.15;
const EDGES = 0.08;

describe('syllabled', () => {
  it('says every syllable there is around one vowel', () => {
    assert.equal(SYLLABLES.length, 2000);
    for (const syllable of SYLLABLES) {
      const vowels = syllabled(syllable).filter((phone) => isVowel(phone));
      assert.equal(vowels.length, 1, syllable);
    }
  });

  it('starts every syllable on a consonant', () => {
    for (const syllable of SYLLABLES) {
      const [first = 'pau'] = syllabled(syllable);
      assert.ok(!isVowel(first), syllable);
    }
  });

  it('reads the letters as English would', () => {
    assert.deepEqual(
      ['mey', 'buz', 'bof', 'cel', 'coc', 'xix', 'guy'].map((each) =>
        syllabled(each).join(' '),
      ),
      ['m ey', 'b ah z', 'b aa f', 's eh l', 'k aa k', 'z ih k s', 'g ay'],
    );
  });

  it('takes nothing that is no syllable', () => {
    assert.throws(() => syllabled('aba'));
    assert.throws(() => syllabled('jab'));
  });
});

describe('named', () => {
  it('leans on the first syllable and on the one after the hyphen', () => {
    const { sounds } = named('mey-buzbof');
    const leant = sounds.filter(({ stress }) => stress === true);
    assert.deepEqual(
      leant.map(({ phone }) => phone),
      ['ey', 'ah'],
    );
  });

  it('lasts as long whichever syllables it is of', () => {
    const voice = callerOf(1, 1);
    for (const syllable of SYLLABLES) {
      const name = `${syllable}-${syllable}${syllable}`;
      const { sounds } = named(name);
      const line = { text: name, phones: sounds, tune: 'fall' } as const;
      const seconds = trackOf(line, voice).ticks * FRAME_SECONDS;
      assert.ok(Math.abs(seconds - LASTS / voice.tempo - EDGES) < 0.003, name);
    }
  });
});
