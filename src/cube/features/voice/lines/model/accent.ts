import {
  isVowel,
  type Phone,
  type Shift,
  type Uttered,
} from '@/sound/shared/speech';

import type { Word } from '../../speaking';

/** The punctuation after a word, `''` for none. */
export type Marked = { mark: string };

/** Where a word stands in what is said: what comes after it, whether a phrase begins with it, and whether it is the last of all. */
type Placing = Marked & { isOpening: boolean; isClosing: boolean };

/**
 * How somebody from somewhere says a word of plain English, by where it stands.
 * The word is written as it ever was.
 */
export type Accent = (word: Word, placing: Placing) => Word;

/** Where the vowels of a valley girl are in the mouth against anybody else's: the back ones at the front of it, the short front ones lower. */
const VALLEY: Partial<Record<Phone, Shift>> = {
  uw: [1.05, 1.85],
  uh: [1.05, 1.3],
  ow: [1.05, 1.5],
  aw: [1, 1.2],
  ah: [1.05, 1.12],
  ih: [1.18, 0.95],
  eh: [1.17, 0.95],
  ae: [1.12, 0.87],
};

/** An `ae` with a nasal after it goes the other way: "can't", "hands". */
const RAISED: Shift = [0.85, 1.12];
const NASALS: ReadonlySet<Phone> = new Set(['m', 'n', 'ng']);

/** What keeps a vowel where it is by coming after it: an `l` only one of the back ones. */
const isHeldBy = (vowel: Phone, after?: Phone): boolean =>
  after === 'r' ||
  (after === 'l' && (vowel === 'uw' || vowel === 'uh' || vowel === 'ow'));

/** One of her sounds with `after` coming after it. */
function moved(sound: Uttered, after?: Phone): Uttered {
  const { phone } = sound;
  if (!isVowel(phone) || isHeldBy(phone, after)) return sound;
  // "Caught" is "cot", and "-ing" is "-een".
  if (phone === 'ao') return { ...sound, phone: 'aa' };
  if (phone === 'ih' && after === 'ng') return { ...sound, phone: 'iy' };
  const shift =
    phone === 'ae' && after !== undefined && NASALS.has(after)
      ? RAISED
      : VALLEY[phone];
  return shift === undefined ? sound : { ...sound, shift };
}

/** The words she leans on wherever they stand, and how much longer that makes what is stressed of them. */
const LEANT_ON: ReadonlySet<string> = new Set([
  'so',
  'like',
  'literally',
  'totally',
  'seriously',
  'forever',
  'never',
  'even',
  'whole',
  'whatever',
]);
const LEANT = 1.3;

/** How much longer that is before a comma, and where a phrase ends. */
const BEFORE_COMMA = 1.5;
const AT_THE_END = 1.9;

const endsPhrase = (mark: string): boolean => /[!.?]/.test(mark);

const drawnOut = (word: Word, mark: string): number => {
  if (endsPhrase(mark)) return AT_THE_END;
  if (mark !== '') return BEFORE_COMMA;
  return LEANT_ON.has(word.spelling.toLowerCase()) ? LEANT : 1;
};

/**
 * Of the valley: vowels of its own, the stressed ones drawn out, and every
 * phrase but the last of a line going up at its end as though it were asked.
 * Once a phrase is begun it is too much trouble to keep the voice up, which
 * creaks on until there is a word to lean on. How the line itself ends is its
 * tune's to say.
 */
export const valley: Accent = (word, { mark, isOpening, isClosing }) => {
  const long = drawnOut(word, mark);
  const creaks = !isOpening && long === 1;
  const rises = !isClosing && endsPhrase(mark);
  const last = word.sounds.findLastIndex(({ phone }) => isVowel(phone));
  return {
    ...word,
    sounds: word.sounds.map(
      (sound, n): Uttered => ({
        ...moved(sound, word.sounds[n + 1]?.phone),
        ...(sound.stress === true && long !== 1 && { long }),
        ...(rises && n === last && { ends: 'rise' as const }),
        ...(creaks && { creaks }),
      }),
    ),
  };
};
