/**
 * The language every game is written in: its words, a sentence of them read,
 * completed or invented, and the design that comes of it. A game of several
 * acts takes a script, which is `act`'s, as is the language's version.
 */

export { compile, type Compiled } from './compile';
export {
  type AimGene,
  type Genome,
  type LinkGene,
  type PerilGene,
  PERILS,
  type TwistGene,
  TWISTS,
  type WithGenome,
} from './gene';
export {
  complete,
  invent,
  mended,
  type Misfit,
  NOTHING_SAID,
  optionsFor,
  type Part,
  readSentence,
  type Said,
  spell,
  type Unread,
} from './sentence';
