const NAME_CONSONANTS = 'bcdfghklmnpqrstvwxyz';
const NAME_VOWELS = 'aeiou';

/** How many syllables there are: a consonant, a vowel and a consonant each. */
export const SYLLABLES =
  NAME_CONSONANTS.length * NAME_VOWELS.length * NAME_CONSONANTS.length;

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
 * `number`, a whole one, in syllables to say aloud, `atLeast` so many, in the
 * code of https://github.com/vzakharov/dahnencode: `mey-buzbof`.
 */
export function sayable(number: bigint, atLeast = 1): string {
  const base = BigInt(SYLLABLES);
  let said = '';
  let left = number;
  for (let count = 0; count < atLeast || left > 0n; count += 1) {
    const isPairDone = count > 0 && count % 2 === 0;
    said = syllable(Number(left % base)) + (isPairDone ? '-' : '') + said;
    left /= base;
  }
  return said;
}
