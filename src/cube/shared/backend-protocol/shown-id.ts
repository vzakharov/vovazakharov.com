import { encode } from 'dahnencode';

import { base64urlBytes } from './base64url';

/** How many names there are: those of up to three syllables, of 2000 each. */
const NAMES = 2000 ** 3;

/**
 * The name the player of public ID `id` is shown by, wherever one is: a first
 * name and a surname, `Foc Muqwib`, or, about once in a hundred, one name alone,
 * `Cbabbab`. Two players may share one, so whatever tells players apart reads
 * `id`.
 */
export function shownId(id: string): string {
  // Six bytes are the most that a number holds whole.
  let number = 0;
  for (const byte of base64urlBytes(id).subarray(0, 6))
    number = number * 256 + byte;
  return encode(number % NAMES)
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/** The syllables of `name`, a `shownId`, three letters each from its end, so only the first may be short. */
export const syllablesOf = (name: string): string[] =>
  name
    .toLowerCase()
    .replace(' ', '')
    .match(/[a-z]{1,3}(?=(?:[a-z]{3})*$)/g) ?? [];

/** Slurs without their vowels, which borrow a `J` for their first letter, as `dahnencode` has its syllables do. */
const SLURS = new Set(['FGT', 'KKK', 'NGG', 'NGR']);

/**
 * What the player of public ID `id` signs a table of scores with: the
 * consonants their `shownId`'s syllables begin with, `SNM` for `Som Nahmen`.
 * About one in 2000 has fewer than three. Many a player shares theirs with
 * another.
 */
export function initialsOf(id: string): string {
  const initials = syllablesOf(shownId(id))
    .map((syllable) => /[^aeiou]/.exec(syllable)?.[0] ?? syllable.charAt(0))
    .join('')
    .toUpperCase();
  return SLURS.has(initials) ? `J${initials.slice(1)}` : initials;
}
