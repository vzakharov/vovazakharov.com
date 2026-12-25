/** What a speaking chip has for a sound of speech: where a mouth rings, and what is blown or buzzed through it. */
export type Phone = {
  /** Hertz of the three places it rings at. */
  rings: readonly [number, number, number];
  /** From 0 to 1: how much of a voice is in it, and how much breath. */
  voice: number;
  hissing: number;
  /** How many hundredths of a second it takes. */
  hundredths: number;
};

const vowel = (
  one: number,
  two: number,
  three: number,
  frames = 13,
): Phone => ({
  rings: [one, two, three],
  voice: 1,
  hissing: 0,
  hundredths: frames,
});

const hiss = (hz: number, frames: number, voice = 0): Phone => ({
  rings: [hz * 0.6, hz, hz * 1.2],
  voice,
  hissing: 0.5,
  hundredths: frames,
});

const murmur = (
  one: number,
  two: number,
  three: number,
  voice = 0.45,
): Phone => ({ rings: [one, two, three], voice, hissing: 0, hundredths: 6 });

export const PHONES = {
  a: vowel(730, 1090, 2440),
  e: vowel(530, 1840, 2480, 11),
  i: vowel(390, 1990, 2550, 9),
  o: vowel(570, 840, 2410, 14),
  u: vowel(520, 1190, 2390, 9),
  ee: vowel(270, 2290, 3010, 14),
  oo: vowel(300, 870, 2240, 14),
  er: vowel(490, 1350, 1690, 14),
  s: hiss(3600, 9),
  sh: hiss(2300, 10),
  f: hiss(3000, 7),
  h: { rings: [600, 1300, 2400], voice: 0, hissing: 0.3, hundredths: 5 },
  z: hiss(3500, 7, 0.5),
  t: hiss(3400, 3),
  k: hiss(1900, 3),
  p: hiss(900, 3),
  d: murmur(300, 1700, 2600),
  g: murmur(300, 1900, 2300),
  b: murmur(250, 900, 2300),
  m: murmur(260, 950, 2200, 0.5),
  n: murmur(260, 1500, 2500, 0.5),
  l: murmur(360, 1100, 2700, 0.7),
  r: murmur(420, 1200, 1600, 0.7),
  w: murmur(290, 700, 2300, 0.6),
  y: murmur(280, 2200, 2950, 0.6),
  '.': { rings: [500, 1500, 2500], voice: 0, hissing: 0, hundredths: 4 },
} as const satisfies Record<string, Phone>;
export type PhoneName = keyof typeof PHONES;

/** What letters are read as, the longest first; a stop is shut for a moment before it opens. */
export const SPELLINGS: ReadonlyArray<
  readonly [letters: string, phones: readonly PhoneName[]]
> = [
  ['tion', ['sh', 'u', 'n']],
  ['igh', ['a', 'ee']],
  ['sh', ['sh']],
  ['ch', ['.', 't', 'sh']],
  ['th', ['f']],
  ['ph', ['f']],
  ['ck', ['.', 'k']],
  ['qu', ['.', 'k', 'w']],
  ['ee', ['ee']],
  ['ea', ['ee']],
  ['oo', ['oo']],
  ['ou', ['a', 'oo']],
  ['ow', ['a', 'oo']],
  ['ai', ['e', 'ee']],
  ['ay', ['e', 'ee']],
  ['oa', ['o', 'oo']],
  ['er', ['er']],
  ['or', ['o', 'r']],
  ['ar', ['a', 'r']],
  ['a', ['a']],
  ['b', ['.', 'b']],
  ['c', ['.', 'k']],
  ['d', ['.', 'd']],
  ['e', ['e']],
  ['f', ['f']],
  ['g', ['.', 'g']],
  ['h', ['h']],
  ['i', ['i']],
  ['j', ['.', 'd', 'sh']],
  ['k', ['.', 'k']],
  ['l', ['l']],
  ['m', ['m']],
  ['n', ['n']],
  ['o', ['o']],
  ['p', ['.', 'p']],
  ['q', ['.', 'k']],
  ['r', ['r']],
  ['s', ['s']],
  ['t', ['.', 't']],
  ['u', ['u']],
  ['v', ['b', 'f']],
  ['w', ['w']],
  ['x', ['.', 'k', 's']],
  ['y', ['ee']],
  ['z', ['z']],
  [' ', ['.', '.', '.']],
];

/** What syllables a machine that has no name to say makes up its words of. */
export const ONSETS = [
  'b',
  'd',
  'g',
  'k',
  'm',
  'n',
  'r',
  't',
  'z',
  'l',
] as const;
export const RHYMES = [
  'a',
  'o',
  'oo',
  'ee',
  'er',
  'ar',
  'on',
  'ax',
  'ik',
] as const;
