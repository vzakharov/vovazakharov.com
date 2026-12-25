/**
 * The next draw on [0, 1) of the generator whose whole state is
 * `state[slot]` (mulberry32), so that whoever copies the state copies its
 * future.
 */
export function drawFrom(state: Int32Array, slot: number): number {
  // Stored first, since the array is what wraps it to 32 bits.
  state[slot] = (state[slot] ?? 0) + 0x6d_2b_79_f5;
  const seed = state[slot] ?? 0;
  let word = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  word ^= word + Math.imul(word ^ (word >>> 7), 61 | word);
  return ((word ^ (word >>> 14)) >>> 0) / 2 ** 32;
}

/** A generator of its own from `seed`, for what is laid out once. */
export function chanceFrom(seed: number): () => number {
  const state = Int32Array.of(seed);
  return () => drawFrom(state, 0);
}
