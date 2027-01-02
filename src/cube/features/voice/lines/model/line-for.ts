import { isVowel, PAUSE, type Tune, type Uttered } from '@/sound/shared/speech';

import {
  among,
  type Dice,
  diceOf,
  DIGITS,
  firstShrink,
  landing,
  type Line,
  type Moment,
  mutter,
  rollsUnder,
  SCRIPT,
  type Scripted,
  secondShrink,
  SHRINKS,
  type Some,
  vocal,
  waking,
  wholeBetween,
  wonder,
  type Word,
} from '../../speaking';
import { named, worded } from '../../words';
import type { Accent, Marked } from './accent';
import { tongueOf } from './tongue';

/** Where a line says the name of whoever hears it. */
const NAME_SLOT = '{name}';

/** A word of a line, and whether a pause follows. */
type Token = Marked & { word: Word; rest: boolean };

const TOKEN = /^(?<letters>[^!,.?]*)(?<mark>[!,.?]*)$/;

const tokens = (text: string, name: string | null): Token[] =>
  text
    .split(/\s+/)
    .filter(Boolean)
    .map((raw) => {
      const { letters = raw, mark = '' } = TOKEN.exec(raw)?.groups ?? {};
      const word = letters === NAME_SLOT ? named(name) : worded(letters);
      return { word, mark, rest: mark !== '' };
    });

const isName = (token?: Token): boolean =>
  token?.word.sounds[0]?.named !== undefined;

/** The pause before a name, and the shorter one after it. */
const BEFORE_NAME: Uttered = { ...PAUSE, beats: 0.35 };
const AFTER_NAME: Uttered = { ...PAUSE, beats: 0.08 };

/** The pause between `token` and the one `after` it, where there is one. */
function between(token: Token, after?: Token): Uttered[] {
  if (after === undefined) return [];
  if (token.rest) return [PAUSE];
  if (isName(after)) return [BEFORE_NAME];
  return isName(token) ? [AFTER_NAME] : [];
}

function assembled(said: readonly Token[], tune?: Tune): Line {
  const text = said.map(({ word, mark }) => word.spelling + mark).join(' ');
  const phones = said.flatMap((token, n) => [
    ...token.word.sounds,
    ...between(token, said[n + 1]),
  ]);
  return { text, phones, tune: tune ?? (text.endsWith('?') ? 'rise' : 'fall') };
}

const inTongue = (said: readonly Token[], n: number): Token[] => {
  const tongue = tongueOf(n);
  return said.map((token) =>
    isName(token) ? token : { ...token, word: tongue(token.word) },
  );
};

const inAccent = (said: readonly Token[], accent: Accent): Token[] =>
  said.map(({ word, mark, rest }, n) => ({
    word: accent(word, {
      mark,
      isOpening: (said[n - 1]?.mark ?? '.') !== '',
      isClosing: n === said.length - 1,
    }),
    mark,
    rest,
  }));

type SpokenOptions = { tune?: Tune; name?: string | null; accent?: Accent };

/**
 * `text` as floor `n` says it: its words from the lexicon or read off their
 * letters, then through the floor's tongue. A `?` at the end raises the pitch
 * there unless `tune` says otherwise. `{name}` is the hearer's own, which no
 * tongue bends, and a crackle where they have none. An `accent` is the
 * speaker's own, whatever the floor's.
 */
export const spoken = (
  text: string,
  n = 1,
  { tune, name = null, accent }: SpokenOptions = {},
): Line => {
  const said = inTongue(tokens(text, name), n);
  return assembled(accent === undefined ? said : inAccent(said, accent), tune);
};

/** How many of a list a floor draws among. */
const WINDOW = 4;

/** The floor by which the visitor is as worn out as they get. */
const WORN_OUT_BY = 33;

/** One of `items`, from further along the list the deeper the floor. */
function wearied<T>(items: Some<T>, n: number, draw: number): T {
  const span = Math.min(WINDOW, items.length);
  const worn = Math.min(1, Math.max(0, (n - 3) / (WORN_OUT_BY - 3)));
  const from = Math.round(worn * (items.length - span));
  return items[from + Math.floor(draw * span)] ?? items[0];
}

const scripted =
  (moment: Scripted) =>
  (n: number, dice: Dice): Line =>
    spoken(among(SCRIPT[moment], dice('line')), n);

/** `word` with every vowel sung at `note` for `beats`. */
const sung = (word: Word, note: number, beats: number): Word => ({
  ...word,
  sounds: word.sounds.map(
    (sound): Uttered =>
      isVowel(sound.phone) ? { ...sound, note, beats } : sound,
  ),
});

/** Five digits read out flat, a pause after each. */
function numbers(n: number, dice: Dice): Line {
  const said = Array.from({ length: 5 }, (_, at) => ({
    word: worded(among(DIGITS, dice(`digit/${at}`))),
    mark: '',
    rest: true,
  }));
  return assembled(inTongue(said, n), 'flat');
}

/** A few syllables stepping down, in no language: a laugh is a laugh. */
function laugh(_: number, dice: Dice): Line {
  const count = wholeBetween(3, 6, dice('count'));
  const said = Array.from({ length: count }, (__, at) => ({
    word: sung(
      worded('ha'),
      8 - 2 * at + wholeBetween(-1, 1, dice(`step/${at}`)),
      0.35,
    ),
    mark: '',
    rest: false,
  }));
  return assembled(said, 'flat');
}

/** The notes a lullaby walks over, in semitones: a pentatonic scale. */
const SCALE = [0, 2, 4, 7, 9, 12, 14] as const;

/** How a bar of three beats may be cut. */
const BARS: Some<readonly number[]> = [[2, 1], [1, 1, 1], [1, 2], [3]];

const LULLABY_STEPS: Some<number> = [-2, -1, -1, 0, 1, 1, 2];

/** Two bars in three, sung on the floor's own nonsense syllables. */
function lullaby(n: number, dice: Dice): Line {
  const beats = [0, 1].flatMap((bar) => among(BARS, dice(`bar/${bar}`)));
  let degree = wholeBetween(2, 4, dice('from'));
  const said = beats.map((length, at) => {
    const step = among(LULLABY_STEPS, dice(`step/${at}`));
    degree = Math.min(SCALE.length - 1, Math.max(0, degree + step));
    const syllable = dice(`syllable/${at}`) < 0.6 ? 'la' : 'loo';
    return {
      word: sung(worded(syllable), SCALE[degree] ?? 0, length),
      mark: '',
      rest: false,
    };
  });
  return assembled(inTongue(said, n), 'flat');
}

const LINES: Record<Moment, (n: number, dice: Dice) => Line> = {
  waking: (_, dice) => waking(dice),
  wonder: (_, dice) => wonder(dice),
  'first-shrink': (_, dice) => firstShrink(dice),
  'second-shrink': (_, dice) => secondShrink(dice),
  shrink: (n, dice) => vocal(wearied(SHRINKS, n, dice('which')), dice),
  landing: (_, dice) => landing(dice),
  mutter: (_, dice) => mutter(dice),
  announcement: (n, dice) => ({
    ...scripted('announcement')(n, dice),
    chime: true,
  }),
  numbers,
  hello: scripted('hello'),
  laugh,
  lullaby,
};

/**
 * What is heard at `moment` on floor `n`: the visitor's own moments as sounds
 * without words, the rest in the floor's tongue. `grain` — a room's, or any
 * other word two viewers share — picks among the variants.
 */
export const lineFor = (moment: Moment, n: number, grain: number): Line =>
  LINES[moment](n, rollsUnder(diceOf(grain), `${n}/${moment}`));
