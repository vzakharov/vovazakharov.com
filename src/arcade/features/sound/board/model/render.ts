import { filterOf, type Samples } from '@/sound/shared/signal';

import type { Law } from '../config/boards';
import { oscillatorOf } from '../lib/oscillator';
import type { Chip, Housing } from './chip';
import { hzOf, type Row, type Track } from './track';

/** Seconds a cabinet goes on after what shook it, the last few of them faded. */
const TAIL = 0.03;
const FADE = 0.006;

/** How loud a volume from 0 to 15 is, 15 being 1. */
function forceOf(law: Law, volume: number): number {
  if (volume <= 0) return 0;
  if (law === 'bit') return 1;
  if (law === 'smooth') return volume / 15;
  if (law === 'linear') return Math.min(15, Math.round(volume)) / 15;
  // To the nearest of its steps, two decibels each, the fourteenth being the last.
  const step = Math.min(0, Math.round(10 * Math.log10(volume / 15)));
  return step < -14 ? 0 : 10 ** (step / 10);
}

/** `samples` as they come out of the cabinet, in place. */
export function boxed<T extends Float32Array>(
  samples: T,
  { lowCut, highCut, ring }: Housing,
  rate: number,
): T {
  const deep = filterOf('high', rate);
  const rings = filterOf('band', rate);
  const shut = filterOf('low', rate);
  const lift = 10 ** (ring.gain / 40);
  for (let i = 0; i < samples.length; i += 1) {
    const thin = deep(samples[i] ?? 0, lowCut, 0.75);
    // `ring.gain` decibels more of what is about its pitch, and all the rest as it was.
    const hum = (lift * lift - 1) * rings(thin, ring.hz, ring.q * lift);
    samples[i] = shut(thin + hum, highCut, 0.7);
  }
  const fade = Math.round(FADE * rate);
  for (let i = 0; i < fade; i += 1) {
    const at = samples.length - 1 - i;
    samples[at] = ((samples[at] ?? 0) * i) / fade;
  }
  return samples;
}

/** `rows` as far as anything is heard of them, and one more to die away in. */
const heardOf = (law: Law, rows: readonly Row[]): readonly Row[] =>
  rows.slice(
    0,
    rows.findLastIndex(({ volumeStep }) => forceOf(law, volumeStep) > 0) + 2,
  );

/** What `track` sounds like from the chip's own cabinet at `rate`, about full scale at volume 15. */
export function voiced(
  { law, frameRate, housing }: Chip,
  { wave, rows: all }: Track,
  rate: number,
): Samples {
  const rows = heardOf(law, all);
  const samples = new Float32Array(
    Math.round((rows.length / frameRate + TAIL) * rate),
  );
  const next = oscillatorOf(wave);
  const isSmooth = law === 'smooth';
  const narrows = law === 'bit' && wave.shape === 'pulse';
  for (const [n, row] of rows.entries()) {
    const begins = Math.round((n * rate) / frameRate);
    const ends = Math.round(((n + 1) * rate) / frameRate);
    const then: Row = isSmooth
      ? (rows[n + 1] ?? { ...row, volumeStep: 0 })
      : row;
    const force = forceOf(law, row.volumeStep);
    const slope = (forceOf(law, then.volumeStep) - force) / (ends - begins);
    const step = hzOf(row.semitone) / rate;
    const bends = isSmooth && row.volumeStep > 0 && then.volumeStep > 0;
    const steeper = bends
      ? (hzOf(then.semitone) / rate - step) / (ends - begins)
      : 0;
    const colour = narrows ? (row.timbre * row.volumeStep) / 15 : row.timbre;
    if (force === 0 && slope === 0) continue;
    for (let i = begins; i < ends; i += 1) {
      const gone = i - begins;
      samples[i] = next(step + steeper * gone, colour) * (force + slope * gone);
    }
  }
  return boxed(samples, housing, rate);
}
