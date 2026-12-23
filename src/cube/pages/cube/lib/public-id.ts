import { base64urlBytes } from '@/cube/shared/backend-protocol';

const NAME_CONSONANTS = 'bcdfghklmnpqrstvwxyz';
const NAME_VOWELS = 'aeiou';
const SYLLABLES =
  NAME_CONSONANTS.length * NAME_VOWELS.length * NAME_CONSONANTS.length;

/** How many names there are. */
const NAMES = SYLLABLES ** 3;

/** The syllable numbered `index`: a consonant, a vowel and a consonant. */
const syllable = (index: number): string => {
  const coda = index % NAME_CONSONANTS.length;
  const open = Math.floor(index / NAME_CONSONANTS.length);
  return (
    NAME_CONSONANTS.charAt(Math.floor(open / NAME_VOWELS.length)) +
    NAME_VOWELS.charAt(open % NAME_VOWELS.length) +
    NAME_CONSONANTS.charAt(coda)
  );
};

/**
 * `number`, a whole one below `NAMES`, as three syllables to say aloud, in the
 * code of https://github.com/vzakharov/dahnencode: `mey-buzbof`.
 */
export const sayable = (number: number): string =>
  `${syllable(Math.floor(number / SYLLABLES ** 2))}-${syllable(
    Math.floor(number / SYLLABLES) % SYLLABLES,
  )}${syllable(number % SYLLABLES)}`;

/**
 * The name `id` is shown by, in the account window and on a sold room's board.
 * Two players may share one, so whatever tells players apart reads `id`.
 */
export function shownId(id: string): string {
  // Six bytes are the most that a number holds whole.
  let number = 0;
  for (const byte of base64urlBytes(id).subarray(0, 6))
    number = number * 256 + byte;
  return sayable(number % NAMES);
}
