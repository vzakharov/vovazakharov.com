import words from '../config/words.json';
import { sure } from './chance';

/** Which word it is, with the space before it if it has one. */
export type WithWord = { word: string };

/**
 * A word the brain may say next. `words.json` holds all of them as one tree,
 * breadth first, and `place` is where in it the word is. Its `chance` is in
 * percent.
 */
export type Exit = WithWord & { chance: number; place: number };

/** The word the race starts from: " me". */
export const FIRST_WORD = 0;

const firstExit = [1];
for (const count of words.exits) {
  firstExit.push(sure(firstExit.at(-1)) + count);
}

/** What the brain may say after the word at `place`. Nothing follows a full stop. */
export function exitsAfter(place: number): Exit[] {
  const first = sure(firstExit[place]);
  return Array.from({ length: sure(words.exits[place]) }, (_, i) => ({
    word: sure(words.word[first + i]),
    chance: sure(words.chance[first + i]),
    place: first + i,
  }));
}

/** Whether nothing follows, for every place. */
export const endsAt: readonly boolean[] = words.exits.map(
  (exits) => exits === 0,
);

export const endsSentence = ({ place }: Exit): boolean => sure(endsAt[place]);
