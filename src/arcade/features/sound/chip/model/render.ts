import type { Law } from '../config/boards';
import { highpass, lowpass, peaking } from '../lib/filters';
import { oscillatorOf } from '../lib/oscillator';
import { FINER, thinned } from '../lib/thin';
import type { Cabinet, Chip } from './chip';
import { hzOf, type Row, type Track } from './track';

/** Seconds a cabinet goes on after what shook it, the last few of them faded. */
const TAIL = 0.03;
const FADE = 0.006;

/** How loud a volume from 0 to 15 is, 15 being 1. */
function forceOf(law: Law, volume: number): number {
  if (volume <= 0) return 0;
  if (law === 'bit') return 1;
  if (law === 'smooth') return volume / 15;
  const step = Math.min(15, Math.round(volume));
  if (step === 0) return 0;
  return law === 'linear' ? step / 15 : 10 ** ((step - 15) * 0.1);
}

/** `samples` as they come out of the cabinet, in place. */
export function boxed<T extends Float32Array>(
  samples: T,
  { low, high, ring }: Cabinet,
  rate: number,
): T {
  const filters = [
    highpass(low, 0.75, rate),
    peaking(ring.hz, ring.q, ring.gain, rate),
    lowpass(high, 0.7, rate),
  ];
  for (let i = 0; i < samples.length; i += 1) {
    let sample = samples[i] ?? 0;
    for (const filter of filters) sample = filter(sample);
    samples[i] = sample;
  }
  const fade = Math.round(FADE * rate);
  for (let i = 0; i < fade; i += 1) {
    const at = samples.length - 1 - i;
    samples[at] = ((samples[at] ?? 0) * i) / fade;
  }
  return samples;
}

/** What `track` sounds like from the chip's own cabinet at `rate`, about full scale at volume 15. */
export function voiced(
  { law, fps, cabinet }: Chip,
  { wave, rows }: Track,
  rate: number,
): Float32Array<ArrayBuffer> {
  const fine = rate * FINER;
  const samples = new Float32Array(
    Math.round((rows.length / fps + TAIL) * fine),
  );
  const next = oscillatorOf(wave);
  const isSmooth = law === 'smooth';
  const narrows = law === 'bit' && wave.shape === 'pulse';
  for (const [n, row] of rows.entries()) {
    const begins = Math.round((n * fine) / fps);
    const ends = Math.round(((n + 1) * fine) / fps);
    const then: Row = isSmooth ? (rows[n + 1] ?? { ...row, volume: 0 }) : row;
    const force = forceOf(law, row.volume);
    const slope = (forceOf(law, then.volume) - force) / (ends - begins);
    const step = hzOf(row.pitch) / fine;
    const bends = isSmooth && row.volume > 0 && then.volume > 0;
    const steeper = bends
      ? (hzOf(then.pitch) / fine - step) / (ends - begins)
      : 0;
    const colour = narrows ? (row.colour * row.volume) / 15 : row.colour;
    if (force === 0 && slope === 0) continue;
    for (let i = begins; i < ends; i += 1) {
      const gone = i - begins;
      samples[i] = next(step + steeper * gone, colour) * (force + slope * gone);
    }
  }
  return boxed(thinned(samples), cabinet, rate);
}
