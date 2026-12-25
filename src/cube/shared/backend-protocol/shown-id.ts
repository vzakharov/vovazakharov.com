import { sayable, SYLLABLES } from '../sayable';
import { base64urlBytes } from './base64url';

const NAME_SYLLABLES = 3;

/** How many names there are. */
const NAMES = SYLLABLES ** NAME_SYLLABLES;

/**
 * The name the player of public ID `id` is shown by: in the account window, on
 * a sold room's board and on their body's badge. Two players may share one, so
 * whatever tells players apart reads `id`.
 */
export function shownId(id: string): string {
  // Six bytes are the most that a number holds whole.
  let number = 0;
  for (const byte of base64urlBytes(id).subarray(0, 6))
    number = number * 256 + byte;
  return sayable(BigInt(number % NAMES), NAME_SYLLABLES);
}
