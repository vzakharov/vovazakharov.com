import {
  isVowel,
  PAUSE,
  type Phone,
  type Uttered,
} from '@/sound/shared/speech';

import type { Word } from '../../speaking';

type Sound = readonly Phone[];

const PLAIN = {
  b: ['b'],
  d: ['d'],
  f: ['f'],
  g: ['g'],
  k: ['k'],
  l: ['l'],
  m: ['m'],
  n: ['n'],
  p: ['p'],
  r: ['r'],
  s: ['s'],
  t: ['t'],
  v: ['v'],
  z: ['z'],
} as const satisfies Record<string, Sound>;

/** A consonant before its vowel. */
const ONSETS: Readonly<Record<string, Sound>> = {
  ...PLAIN,
  c: ['k'],
  h: ['hh'],
  j: ['jh'],
  q: ['k', 'w'],
  w: ['w'],
  x: ['z'],
  y: ['y'],
};

/** A `c` before one of these is said as an `s`. */
const SOFTENS = /[ei]/;

/** A consonant after its vowel, where it leaves the vowel as it is. */
const CODAS: Readonly<Record<string, Sound>> = {
  ...PLAIN,
  c: ['k'],
  q: ['k'],
  x: ['k', 's'],
};

const SHORT_VOWELS: Readonly<Record<string, Sound>> = {
  a: ['ae'],
  e: ['eh'],
  i: ['ih'],
  o: ['aa'],
  u: ['ah'],
};

/** The ends of a syllable whose last letter is heard in its vowel. */
const RHYMES: Readonly<Record<string, Sound>> = {
  ah: ['aa'],
  eh: ['eh'],
  ih: ['ih'],
  oh: ['ow'],
  uh: ['ah'],
  ar: ['aa', 'r'],
  er: ['er'],
  ir: ['er'],
  or: ['ao', 'r'],
  ur: ['er'],
  aw: ['ao'],
  ew: ['y', 'uw'],
  iw: ['iy', 'w'],
  ow: ['aw'],
  uw: ['uw'],
  ay: ['ey'],
  ey: ['ey'],
  iy: ['iy'],
  oy: ['oy'],
  uy: ['ay'],
};

/** The vowel a consonant on its own is said with. */
const ALONE: Sound = ['ah'];

/**
 * The sounds of `syllable`, a consonant, a vowel and a consonant. The first of a
 * name may lack its consonant, or be one alone: `eb`, `c`.
 */
export function syllabled(syllable: string): Sound {
  if (syllable.length === 1) {
    const alone = ONSETS[syllable];
    if (alone !== undefined) return [...alone, ...ALONE];
  }
  const [onset = '', vowel = '', coda = ''] = syllable.padStart(3);
  const short = SHORT_VOWELS[vowel];
  const closed = CODAS[coda];
  const rhyme =
    RHYMES[vowel + coda] ?? (short && closed && [...short, ...closed]);
  const before =
    onset === 'c' && SOFTENS.test(vowel)
      ? ['s' as const]
      : onset === ' '
        ? []
        : ONSETS[onset];
  if (before === undefined || rhyme === undefined) {
    throw new Error(`Not a syllable of a name: ${syllable}`);
  }
  return [...before, ...rhyme];
}

/** Between a first name and a surname: how long it is held, in beats. */
const BREAK: Uttered = { ...PAUSE, beats: 0.12 };

/** What stands in, unheard, for the name of a player who has none. */
const NOBODYS = 'Nam Namnam';

const uttered = (syllable: string, leans: boolean): Uttered[] =>
  syllabled(syllable).map((phone) => ({
    phone,
    ...(leans && isVowel(phone) && { stress: true }),
  }));

/** The syllables of `name`, three letters each from its end, so only the first may be short. */
const syllablesOf = (name: string): string[] =>
  name
    .toLowerCase()
    .replace(' ', '')
    .match(/[a-z]{1,3}(?=(?:[a-z]{3})*$)/g) ?? [];

/**
 * The word for `name`, a player's `shownId`, such as `Mey Buzbof` or `Cbab`;
 * for null, a crackle. It leans on the first syllable and, in a name of three,
 * on the second, with a break before that one if a surname starts there.
 * Every one lasts as long, so that all who hear a line hear the rest of it
 * together.
 */
export function named(name: string | null): Word {
  const said = name ?? NOBODYS;
  const syllables = syllablesOf(said);
  const sounds = syllables.flatMap((syllable, at) => {
    const isPair = at > 0 && at === syllables.length - 2;
    return [
      ...(isPair && said.includes(' ') ? [BREAK] : []),
      ...uttered(syllable, at === 0 || isPair),
    ];
  });
  return {
    spelling: name ?? '…',
    sounds: sounds.map((sound) => ({
      ...sound,
      named: name === null ? 'lost' : 'heard',
    })),
  };
}
