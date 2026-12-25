import { encode } from 'dahnencode';

import { base64urlBytes } from './base64url';

/** How many names there are: those of up to three syllables, of 2000 each. */
const NAMES = 2000 ** 3;

/**
 * The name the player of public ID `id` is shown by: in the account window, on
 * a sold room's board, on their body's badge and in the telephone's calls. It
 * is a first name and a surname, `Foc Muqwib`, or, about once in a hundred, one
 * name alone, `Cbabbab`. Two players may share one, so whatever tells players
 * apart reads `id`.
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
