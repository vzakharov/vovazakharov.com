/** The value `share` of `values` lie under. */
export function percentile(values: Iterable<number>, share: number): number {
  const sorted = Float64Array.from(values).toSorted();
  const at = (sorted.length - 1) * share;
  const under = sorted[Math.floor(at)] ?? 0;
  return (
    under +
    ((sorted[Math.floor(at) + 1] ?? under) - under) * (at - Math.floor(at))
  );
}

export const median = (values: Iterable<number>): number =>
  percentile(values, 0.5);

/** `count` values from `low` to `high`, each as many times the last. */
export const spaced = (low: number, high: number, count: number): number[] =>
  Array.from(
    { length: count },
    (_, i) => low * (high / low) ** (i / (count - 1)),
  );

/** How a running quantile learns: `share` of what it sees is to lie under it, and `slow` is the least it moves by. */
type Learning = { share: number; slow: number };

/**
 * A quantile of what it is shown so far, for values that differ by a few units
 * at most, as logarithms do: quick to move at first, then slow.
 */
export function tracked({ share, slow }: Learning): (value: number) => number {
  let at: number | null = null;
  let seen = 0;
  return (value) => {
    at ??= value;
    const step = Math.max(slow, 3 / (1 + seen / 8));
    seen += 1;
    at += step * (value > at ? share : share - 1);
    return at;
  };
}

/** Where in `list` the value is that lies nearest `value`, by `far`. */
export function nearestIn(
  list: readonly number[],
  value: number,
  far: (a: number, b: number) => number = (a, b) => Math.abs(a - b),
): number {
  const misses = list.map((one) => far(one, value));
  return misses.indexOf(Math.min(...misses));
}
