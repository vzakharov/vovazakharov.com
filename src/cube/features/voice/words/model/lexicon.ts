import { isPhone, sounded, type Uttered } from '@/sound/shared/speech';

import type { Word } from '../../speaking';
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
