export type {
  AimGene,
  Genome,
  LinkGene,
  PerilGene,
  TwistGene,
} from './config/genes';
export { compile } from './model/compile';
export { complete, invent, type Misfit, type Said } from './model/invent';
export { type Options, optionsFor } from './model/options';
export {
  ANYTHING,
  type Part,
  PARTS,
  type Reading,
  readSentence,
  spell,
} from './model/sentence';
