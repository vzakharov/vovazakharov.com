/** All the way round, in radians. */
export const TURN = 2 * Math.PI;

export const clamp = (value: number, least = 0, most = 1): number =>
  Math.max(least, Math.min(most, value));

export const mix = (from: number, to: number, share: number): number =>
  from + (to - from) * share;

/** What is left of `value` going round every `by`, never below zero. */
export const cycled = (value: number, by: number): number =>
  ((value % by) + by) % by;

/** Whichever of `all` costs least, the first of those that cost the same. */
export function cheapest<T>(
  all: readonly [T, ...T[]],
  costOf: (one: T) => number,
): T {
  let [best] = all;
  let least = costOf(best);
  for (const one of all) {
    const cost = costOf(one);
    if (cost < least) [best, least] = [one, cost];
  }
  return best;
}

/** A number on [0, 1) of a whole place, the same each time: speckle. */
export function speckle(x: number, y: number, seed = 0): number {
  let word = Math.imul(x + 0x9e_37, 0x85_eb_ca_6b);
  word = Math.imul(word ^ (word >>> 13), 0x5b_d1_e9_95);
  word = Math.imul(word ^ (y + seed * 7919), 0xc2_b2_ae_35);
  word = Math.imul(word ^ (word >>> 15), 0x27_d4_eb_2f);
  return ((word ^ (word >>> 13)) >>> 0) / 2 ** 32;
}

const eased = (t: number): number => t * t * (3 - 2 * t);

/** Smooth noise on [0, 1), a wave about every whole number long. */
export function noise(x: number, y: number, seed = 0): number {
  const [left, top] = [Math.floor(x), Math.floor(y)];
  const across = eased(x - left);
  const row = (down: number): number =>
    mix(speckle(left, down, seed), speckle(left + 1, down, seed), across);
  return mix(row(top), row(top + 1), eased(y - top));
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** The share of light from which a dot of a four by four screen is lit. */
export const screenAt = (x: number, y: number): number =>
  ((BAYER[(y & 3) * 4 + (x & 3)] ?? 0) + 0.5) / 16;
