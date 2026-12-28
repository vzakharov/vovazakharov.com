/** The drawing qualities, sharpest first: the order the key cycles them in. */
export const QUALITIES = ['high', 'medium', 'low'] as const;

export type Level = (typeof QUALITIES)[number];

/** The share of the screen's own resolution the canvas holds at each level. */
export const DETAIL: Record<Level, number> = {
  high: 1,
  medium: 0.75,
  low: 0.5,
};

const NEXT: Record<Level, Level> = {
  high: 'medium',
  medium: 'low',
  low: 'high',
};

/** Canvas pixels per CSS pixel at `level` on a screen of `device` ratio. */
export const pixelRatio = (level: Level, device: number): number =>
  DETAIL[level] * device;

export const nextLevel = (level: Level): Level => NEXT[level];
