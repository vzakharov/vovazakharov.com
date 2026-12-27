/** A source of uniform numbers in `[0, 1)`. */
export type Random = () => number;

/**
 * A seeded source, so a seed alone reproduces everything drawn from it. The
 * algorithm is mulberry32: 32 bits of state, fast, and well spread even for
 * neighbouring seeds, which is what a meadow of consecutive seeds needs.
 */
export function mulberry32(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}
