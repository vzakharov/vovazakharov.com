import { sounded } from './letters';
import type { Uttered, Word } from './line';
import { isPhone } from './phone';
import { LEXICON } from './pronunciations';

function parsed(entry: string): Uttered[] {
  return entry.split(' ').map((token) => {
    const stress = token.endsWith('1');
    const phone = stress ? token.slice(0, -1) : token;
    if (!isPhone(phone)) throw new Error(`Not a phone: ${token}`);
    return stress ? { phone, stress } : { phone };
  });
}

/** A written word with its sound: the lexicon's, or read off its letters. */
export function worded(spelling: string): Word {
  const entry = LEXICON[spelling.toLowerCase()];
  return {
    spelling,
    sounds: entry === undefined ? sounded(spelling) : parsed(entry),
  };
}
