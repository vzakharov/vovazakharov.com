import {
  isVowel,
  PAUSE,
  type Phone,
  type Uttered,
} from '@/sound/shared/speech';

import type { Word } from './line';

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

/** The sounds of `syllable`, a consonant, a vowel and a consonant. */
export function syllabled(syllable: string): Sound {
  const [onset = '', vowel = '', coda = ''] = syllable;
  const rhyme = RHYMES[vowel + coda] ?? [
    ...(SHORT_VOWELS[vowel] ?? []),
    ...(CODAS[coda] ?? []),
  ];
  const before =
    onset === 'c' && SOFTENS.test(vowel) ? ['s' as const] : ONSETS[onset];
  if (before === undefined || rhyme.length === 0) {
    throw new Error(`Not a syllable of a name: ${syllable}`);
  }
  return [...before, ...rhyme];
}

/** The hyphen: how long it is held, in beats. */
const HYPHEN: Uttered = { ...PAUSE, beats: 0.12 };

/** What stands in, unheard, for the name of a player who has none. */
const NOBODYS = 'nam-namnam';

const uttered = (syllable: string, leans: boolean): Uttered[] =>
  syllabled(syllable).map((phone) => ({
    phone,
    ...(leans && isVowel(phone) && { stress: true }),
  }));

/**
 * The word for `name`, a player's public one such as `mey-buzbof`, leaning on
 * the first syllable and on the one after the hyphen; for null, a crackle.
 * Every one lasts as long, so that all who hear a line hear the rest of it
 * together.
 */
export function named(name: string | null): Word {
  const [first = '', rest = ''] = (name ?? NOBODYS).split('-');
  const sounds = [
    ...uttered(first, true),
    HYPHEN,
    ...uttered(rest.slice(0, 3), true),
    ...uttered(rest.slice(3), false),
  ];
  return {
    spelling: name ?? '…',
    sounds: sounds.map((sound) => ({
      ...sound,
      named: name === null ? 'lost' : 'heard',
    })),
  };
}
