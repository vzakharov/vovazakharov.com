import type { Figure } from '../config/figures';

/** What a kind is called, and what kind of figure the name asks for. */
export type Name = {
  one: string;
  many: string;
  /** What a picture of it is drawn as: a body plan or a stuff, from `FIGURES`. */
  figure: Figure;
};

/** What one of a thing is spoken of as. */
export type Pronoun = 'IT' | 'SHE' | 'HE';

/** A name as a sentence needs it. */
export type Noun = Name & {
  /** Whether it is a stuff, which has no plural: rust, snow. */
  mass: boolean;
  pronoun: Pronoun;
};

/** A noun taken for what there is of it: `sole` where there is only ever one. */
export type Subject = Noun & { sole: boolean };

/** Whose English a machine speaks. */
export const VOICES = [
  /** Says it, and no more. */
  'plain',
  /** Translated by a cousin: no articles, no plurals, much joy. */
  'eager',
  /** An official who would rather be at lunch. */
  'stern',
  /** Sold by the yard. */
  'loud',
  /** Sorry to trouble you. */
  'polite',
] as const;
export type Voice = (typeof VOICES)[number];
