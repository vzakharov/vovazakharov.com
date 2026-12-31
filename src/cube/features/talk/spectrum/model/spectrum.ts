import { type Complex, fft } from '@/scene/shared/lib/fft';

import { TALK } from '@/cube/shared/backend-protocol';

import { percentile, tracked } from './arithmetic';

/** Samples a second of the speech listened to. */
export const HEARD_AT = 16_000;

/** Samples in a frame. */
export const HEARD_HOP = HEARD_AT / TALK.frames;

/** Samples the transform takes, and the bins it gives that differ. */
const TAKEN = 1024;
const BINS = TAKEN / 2 + 1;

/** The part of the spectrum bin `k` holds, by its middle, in hertz. */
const hertzOf = (k: number): number => (k * HEARD_AT) / TAKEN;

export const signalOf = (): Complex => ({
  re: new Float64Array(TAKEN),
  im: new Float64Array(TAKEN),
});

export const hanning = (n: number): Float64Array =>
  Float64Array.from(
    { length: n },
    (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)),
  );

/** Reads the sample of a sound at a place in it, 0 off either end. */
export type Reading = (at: number) => number;

/** Reads the spectrum of the `n` samples about a place in a sound. */
function windowed(
  n: number,
): (sample: Reading, middle: number) => Float64Array {
  const window = hanning(n);
  const signal = signalOf();
  const { re, im } = signal;
  return (sample, middle) => {
    re.fill(0);
    im.fill(0);
    const from = middle - (n >> 1);
    for (let i = 0; i < n; i += 1) re[i] = sample(from + i) * (window[i] ?? 0);
    fft(signal);
    return Float64Array.from(
      { length: BINS },
      (_, k) => (re[k] ?? 0) ** 2 + (im[k] ?? 0) ** 2,
    );
  };
}

/** `power` less what is `always` there, which leaves at least a fiftieth of it. */
const cleared = (power: number, always: number): number =>
  Math.max(power - 1.5 * always, 0.02 * power);

/** Reads spectra of a sound that goes on, less what has been there all along. */
export function spectraLive(
  n: number,
): (sample: Reading, middle: number) => Float64Array {
  const read = windowed(n);
  const always = Array.from({ length: BINS }, () =>
    tracked({ quantile: 0.15, crawl: 0.1 }),
  );
  return (sample, middle) =>
    read(sample, middle).map((power, k) => {
      const some = power + 1e-12;
      return cleared(some, Math.exp(always[k]?.(Math.log(some)) ?? 0));
    });
}

/** The spectra of every frame of a whole sound, less what is there throughout. */
export function spectraWhole(samples: Float64Array, n: number): Float64Array[] {
  const read = windowed(n);
  const sample: Reading = (at) => samples[at] ?? 0;
  const spectra = Array.from(
    { length: Math.floor(samples.length / HEARD_HOP) },
    (_, t) => read(sample, t * HEARD_HOP),
  );
  const always = Float64Array.from({ length: BINS }, (_, k) =>
    percentile(
      spectra.map((spectrum) => spectrum[k] ?? 0),
      0.15,
    ),
  );
  return spectra.map((spectrum) =>
    spectrum.map((power, k) => cleared(power, always[k] ?? 0)),
  );
}

/** How loud the `n` samples `spectrum` is of are between two pitches, in hertz. */
export function loudness(
  spectrum: Float64Array,
  n: number,
  low: number,
  high: number,
): number {
  let sum = 0;
  for (const [k, power] of spectrum.entries()) {
    if (hertzOf(k) >= low && hertzOf(k) < high) sum += power;
  }
  return Math.sqrt(sum / n / 512);
}

/** Where what is above 1 kHz has its middle, and how wide it lies, in hertz. */
export function hissOf(spectrum: Float64Array): {
  centre: number;
  spread: number;
} {
  let [all, first, second] = [0, 0, 0];
  for (const [k, power] of spectrum.entries()) {
    const hertz = hertzOf(k);
    if (hertz <= 1000) continue;
    const some = power + 1e-12;
    all += some;
    first += some * hertz;
    second += some * hertz * hertz;
  }
  const centre = first / all;
  return {
    centre,
    spread: 2.5 * Math.sqrt(Math.max(0, second / all - centre ** 2)),
  };
}

/** The bins from `low` to `high` hertz, and one more either side. */
export const binsIn = (low: number, high: number): number[] =>
  Array.from({ length: BINS }, (_, k) => k).filter(
    (k) => hertzOf(k) >= low - 20 && hertzOf(k) < high + 20,
  );
