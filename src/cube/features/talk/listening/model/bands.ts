import { binsIn, HEARD_AT, spaced } from '../../spectrum';

/** What is known by how loud each of `BAND_COUNT` bands of it is. */
export type Banded = { bands: Float64Array };

/** Where one band ends and the next begins, in hertz. */
const BAND_EDGES = [
  ...Array.from({ length: 9 }, (_, i) => 100 * (i + 1)),
  ...spaced(1000, 5000, 19),
];

const RANGES = BAND_EDGES.slice(1).map((to, b) => ({
  from: BAND_EDGES[b] ?? 0,
  to,
}));

export const BAND_COUNT = RANGES.length;

/** How much of the whole each band counts for: those over the third resonance, less. */
export const SHARES = ((): Float64Array => {
  const weights = RANGES.map(({ from }) => (from < 3200 ? 1 : 0.35));
  const all = weights.reduce((sum, weight) => sum + weight, 0);
  return Float64Array.from(weights, (weight) => weight / all);
})();

/** How far under its loudest band another still counts, in decibels. */
const DEEP = 28;

/** Samples about a frame its bands are read off. */
export const WIDE_LOOK = 0.032 * HEARD_AT;

const BINS = RANGES.map(({ from, to }) => binsIn(from, to));

/** Decibels in each band. */
export const bandsOf = (spectrum: Float64Array): Float64Array =>
  Float64Array.from(BINS, (bins) => {
    const sum = bins.reduce((all, k) => all + (spectrum[k] ?? 0), 0);
    return 10 * Math.log10(sum / bins.length + 1e-10);
  });

/** `bands` less `off`, taken from the loudest, floored, and set about their own middle. */
export function levelled(
  bands: Float64Array,
  off?: Float64Array,
): Float64Array {
  const level = bands.map((v, b) => v - (off?.[b] ?? 0));
  const top = Math.max(...level);
  let middle = 0;
  for (const [b, v] of level.entries()) {
    const kept = Math.max(v - top, -DEEP);
    level[b] = kept;
    middle += kept * (SHARES[b] ?? 0);
  }
  return level.map((v) => v - middle);
}

/** Places in each band a resonance is read at. */
const TASTES = 7;
const TASTED = RANGES.flatMap(({ from, to }) =>
  Array.from(
    { length: TASTES },
    (_, i) => from + ((to - from) * i) / (TASTES - 1),
  ),
);

/** What one of the mouth's resonances, `rate` samples a second, does to a tone at `at`, as power. */
export function ringing(
  rate: number,
  hertz: number,
  width: number,
  at: number,
): number {
  const c = -Math.exp((-2 * Math.PI * width) / rate);
  const b =
    2 *
    Math.exp((-Math.PI * width) / rate) *
    Math.cos((2 * Math.PI * hertz) / rate);
  const w = (2 * Math.PI * at) / rate;
  const re = 1 - b * Math.cos(w) - c * Math.cos(2 * w);
  const im = b * Math.sin(w) + c * Math.sin(2 * w);
  return (1 - b - c) ** 2 / (re * re + im * im);
}

/** A resonance, read all over the bands. */
export const ringingOver = (
  rate: number,
  hertz: number,
  width: number,
): Float64Array =>
  Float64Array.from(TASTED, (at) => ringing(rate, hertz, width, at));

/** The bands of three resonances in a row. */
export const ringingTogether = (
  first: Float64Array,
  second: Float64Array,
  third: Float64Array,
): Float64Array =>
  Float64Array.from({ length: BAND_COUNT }, (_, b) => {
    let sum = 0;
    for (let i = b * TASTES; i < (b + 1) * TASTES; i += 1) {
      sum += (first[i] ?? 0) * (second[i] ?? 0) * (third[i] ?? 0);
    }
    return 10 * Math.log10(sum / TASTES);
  });

/** Each band's middle, by its logarithm, about that of 1100 Hz. */
const MIDDLES = RANGES.map(
  ({ from, to }) => Math.log(Math.sqrt(from * to)) - 7,
);

/** The parabola that lies nearest `values` over the bands, read back at each. */
export function leaning(values: Float64Array): Float64Array {
  const powers = [0, 1, 2] as const;
  const rows = powers.map((i) => [
    ...powers.map((j) =>
      MIDDLES.reduce((sum, x, b) => sum + (SHARES[b] ?? 0) * x ** (i + j), 0),
    ),
    MIDDLES.reduce(
      (sum, x, b) => sum + (SHARES[b] ?? 0) * x ** i * (values[b] ?? 0),
      0,
    ),
  ]);
  for (const [i, pivot] of rows.entries()) {
    for (const [j, row] of rows.entries()) {
      if (i === j) continue;
      const share = (row[i] ?? 0) / (pivot[i] ?? 1);
      for (const [k, v] of pivot.entries()) row[k] = (row[k] ?? 0) - share * v;
    }
  }
  const terms = rows.map((row, i) => (row[3] ?? 0) / (row[i] ?? 1));
  return Float64Array.from(MIDDLES, (x) =>
    terms.reduce((sum, term, i) => sum + term * x ** i, 0),
  );
}
