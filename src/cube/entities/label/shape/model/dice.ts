/** A draw from `[0, 1)` by its name, the same each time on one label. */
export type Dice = (name: string) => number;

/** The one of `from` that `draw` falls on. */
export function oneOf<T>(from: readonly T[], draw: number): T {
  const one = from[Math.floor(draw * from.length)];
  if (one === undefined) throw new RangeError(`Not a draw: ${String(draw)}`);
  return one;
}

/** The whole number from `least` to `most` that `draw` falls on. */
export const whole = (draw: number, least: number, most: number): number =>
  least + Math.floor(draw * (most - least + 1));
