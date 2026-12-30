import type { Vec3 } from '@/cube/entities/world';

/** A point of the sheet, in its pixels. */
export type OnSheet = readonly [x: number, y: number];

/** The middle of its stance on the sheet, and the sheet's lower edge, where it runs off it. */
export const STANCE_MIDDLE = 615;
export const SHEET_FOOT = 1600;

/** How high its waist is, in pixels: what is over it comes down with the trousers. */
export const WAIST = 575;

/** The point of the figure `[x, y]` of the sheet is, `ahead` of it. */
export const asDrawn = ([x, y]: OnSheet, ahead = 0): Vec3 => [
  ahead,
  SHEET_FOOT - y,
  x - STANCE_MIDDLE,
];

/** How high a point `high` up is once the trousers are a heap by `crumple`. */
export const fallen = (high: number, crumple: number): number =>
  high >= WAIST ? high - WAIST * 0.82 * crumple : high * (1 - 0.82 * crumple);
