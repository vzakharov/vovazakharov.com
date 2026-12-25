import { encode } from 'dahnencode';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

<<<<<<< HEAD
import { isVowel } from '@/sound/shared/speech';
import { FRAME_SECONDS, trackOf } from '@/sound/shared/speech/index.test-only';

import { sayable, SYLLABLES } from '@/cube/shared/sayable';

=======
>>>>>>> origin/main
import { named, syllabled } from './name';
import { callerOf } from './voice';

/** Every syllable a player's name may start with, the short ones among them. */
const FIRST = Array.from({ length: 2000 }, (_, i) => encode(i));

/** Every whole one, as the rest of a name is made of. */
const EVERY = Array.from({ length: 2000 }, (_, i) => encode(2000 + i).slice(1));

/** Seconds of a name at an unhurried pace, and of the hush around a line. */
const LASTS = 1.15;
const EDGES = 0.08;

describe('syllabled', () => {
  it('says every syllable there is around one vowel', () => {
    for (const syllable of [...FIRST, ...EVERY]) {
      const vowels = syllabled(syllable).filter((phone) => isVowel(phone));
      assert.equal(vowels.length, 1, syllable);
    }
  });

  it('starts every syllable on a consonant', () => {
    for (const syllable of EVERY) {
      const [first = 'pau'] = syllabled(syllable);
      assert.ok(!isVowel(first), syllable);
    }
  });

  it('reads the letters as English would', () => {
    assert.deepEqual(
      ['mey', 'buz', 'bof', 'cel', 'coc', 'xix', 'guy', 'jig'].map((each) =>
        syllabled(each).join(' '),
      ),
      [
        'm ey',
        'b ah z',
        'b aa f',
        's eh l',
        'k aa k',
        'z ih k s',
        'g ay',
        'jh ih g',
      ],
    );
    assert.deepEqual(
      ['eb', 'c'].map((each) => syllabled(each).join(' ')),
      ['eh b', 'k ah'],
    );
  });

  it('takes nothing that is no syllable', () => {
    assert.throws(() => syllabled('aba'));
    assert.throws(() => syllabled('baj'));
  });
});

describe('named', () => {
  it('leans on the first name and on the surname', () => {
    const { sounds } = named('Mey Buzbof');
    const leant = sounds.filter(({ stress }) => stress === true);
    assert.deepEqual(
      leant.map(({ phone }) => phone),
      ['ey', 'ah'],
    );
  });

  it('breaks between a first name and a surname, and nowhere in one name', () => {
    const [two, one] = ['Mey Buzbof', 'Cbabbab'].map((name) =>
      named(name)
        .sounds.map(({ phone }) => phone)
        .join(' '),
    );
    assert.equal(two, 'm ey pau b ah z b aa f');
    assert.equal(one, 'k ah b ae b b ae b');
  });

  it('lasts as long whichever syllables it is of', () => {
    const voice = callerOf(1, 1);
    const short = [
      'B',
      'Eb',
      'Cab',
      'Cbab',
      'Zebcab',
      'Cbabbab',
      'Eb Babbab',
      'Jag',
      'Jig Jinjeg',
    ];
    const whole = EVERY.map((each) => `${each} ${each}${each}`);
    for (const name of [...short, ...whole]) {
      const { sounds } = named(name);
      const line = { text: name, phones: sounds, tune: 'fall' } as const;
      const seconds = trackOf(line, voice).ticks * FRAME_SECONDS;
      assert.ok(Math.abs(seconds - LASTS / voice.tempo - EDGES) < 0.003, name);
    }
  });
});
