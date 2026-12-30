/**
 * What a machine holds: a sentence turned into its game, with its words,
 * pictures and sound. The same sentence is the same machine wherever it is
 * said. Reading the sentence is `entities/game`'s.
 */

export { type Held, heldOf, type Known } from './model/held';
export {
  type Cast,
  type ComposerOf,
  holdingOf,
  type Trouble,
} from './model/holding';
export { sayingsOf, titleSaid } from './model/sayings';
