/** What a stretch of a song is: which of its two tunes, or neither. */
export type Telling = 'opens' | 'tells' | 'leaves' | 'breaks' | 'closes';

/** A stretch of a song, and how much of the band plays through it, from 0 to 1. */
export type Stretch = { tells: Telling; crowd: number };

/**
 * What a song goes through between its opening and its close, eight bars to
 * each, to be gone round again for as long as it lasts.
 */
export const FORMS = [
  ['tells', 'tells', 'leaves', 'tells', 'breaks', 'leaves', 'tells'],
  ['tells', 'leaves', 'tells', 'leaves', 'breaks', 'tells', 'leaves'],
  ['tells', 'tells', 'leaves', 'breaks', 'tells', 'leaves', 'tells'],
  ['tells', 'breaks', 'tells', 'leaves', 'tells', 'breaks', 'leaves'],
  ['leaves', 'tells', 'leaves', 'tells', 'breaks', 'tells', 'tells'],
] as const satisfies ReadonlyArray<readonly Telling[]>;
