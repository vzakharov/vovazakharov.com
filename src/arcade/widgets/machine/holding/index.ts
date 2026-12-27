/**
 * What a machine holds: a sentence turned into its game, each act with its
 * words, picture and sound, and what the critic made of it. The same sentence
 * is the same machine wherever it is said. Reading the sentence is
 * `entities/game`'s.
 */

export { type Held, heldOf, type Known } from './model/held';
export {
  type Cast,
  type ComposerOf,
  holdingOf,
  type Trouble,
} from './model/holding';
export { sayingsOf } from './model/sayings';
