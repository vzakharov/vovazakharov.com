import { A_TO_L } from './a-to-l';
import { M_TO_Z } from './m-to-z';

/**
 * How the words of the scripted lines sound: phones apart by spaces, a `1`
 * after the vowel the word leans on. English spelling says too little about
 * its sound for these to be left to `sounded`.
 */
export const LEXICON: Readonly<Record<string, string>> = {
  ...A_TO_L,
  ...M_TO_Z,
};
