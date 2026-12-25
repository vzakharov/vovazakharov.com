/** Whose English a machine speaks, and how many of them do. */
export const VOICES = [
  /** Says it, and no more. */
  ['plain', 5],
  /** Translated by a cousin: no articles, no plurals, much joy. */
  ['eager', 2.5],
  /** An official who would rather be at lunch. */
  ['stern', 2],
  /** Sold by the yard. */
  ['loud', 2],
  /** Sorry to trouble you. */
  ['polite', 1.5],
] as const;
export type Voice = (typeof VOICES)[number][0];
