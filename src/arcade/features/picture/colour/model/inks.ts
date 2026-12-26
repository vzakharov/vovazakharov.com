/**
 * Which ink number is what. A machine has 32 rows of eight inks; a picture of a
 * thing is drawn in one row's slots, so that the same picture laid in another
 * row is the thing in another state.
 */
export const SLOT = {
  main: 1,
  shade: 2,
  light: 3,
  second: 4,
  deep: 5,
  dark: 6,
  white: 7,
} as const;
export type Slot = (typeof SLOT)[keyof typeof SLOT];

export const ROW = {
  /** The glass's own: `INK`. */
  own: 0,
  /** What lies behind everything, from its top or far end, three rows long. */
  sky: 1,
  /** The big letters', two rows long. */
  logo: 4,
  scared: 6,
  /** Everything lit at once. */
  flash: 7,
  /** The first of the kinds'. */
  kinds: 8,
  /** The first of those kept for what a game is inside of, `OUTERS` of them. */
  outer: 29,
} as const;

/** How many of the games one is inside of are shown, the nearest ones. */
export const OUTERS = 3;

export const INK_ROWS = 32;

/** How many inks a sky goes through. */
export const SKY = 24;
/** How many a big letter's face goes through; its rim and side come after. */
export const FACE = 12;

export const INK = {
  /** Where there is nothing. */
  back: 0,
  text: 1,
  dim: 2,
  accent: 3,
  other: 4,
  /** What a panel of figures is on. */
  panel: 5,
  black: 6,
  white: 7,
  sky: ROW.sky * 8,
  logo: ROW.logo * 8,
  /** The line round a big letter, and round the player. */
  rim: ROW.logo * 8 + FACE,
  side: ROW.logo * 8 + FACE + 1,
  /** The line round what harms. */
  harm: ROW.logo * 8 + FACE + 2,
  /** What a box of words is on, and what a letter's shadow is: every ink words are written in stands out on it. */
  box: ROW.logo * 8 + FACE + 3,
} as const;

/** What words are written in. */
export const WRITTEN: readonly number[] = [
  INK.text,
  INK.dim,
  INK.accent,
  INK.other,
];

/** Whether an ink is of what words are written on. */
export const isGround = (ink: number): boolean =>
  ink === INK.back || ink === INK.panel || ink === INK.black || ink === INK.box;

/** Whether an ink is of what lies behind things rather than of a thing. */
export const isBehind = (ink: number): boolean =>
  isGround(ink) || (ink >= INK.sky && ink < INK.logo);

export const inkOf = (row: number, slot: Slot): number => row * 8 + slot;
