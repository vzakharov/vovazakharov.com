import { pitchAt, roundTo, type Scale } from '../lib/scale';
import type { Line, Tone } from './motif';

const mean = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);

/** How far `value` is outside `[least, most]`. */
const outside = (value: number, least: number, most: number): number =>
  Math.max(0, least - value, value - most);

/** The notes of each bar, in order. */
function barsOf(line: Line, bar: number): Tone[][] {
  const bars = new Map<number, Tone[]>();
  for (const tone of line) {
    const nth = Math.floor(tone.onset / bar);
    bars.set(nth, [...(bars.get(nth) ?? []), tone]);
  }
  return [...bars.values()];
}

/** The share of `bars` that `holds`. */
const shareOf = (
  bars: readonly Tone[][],
  holds: (tones: readonly Tone[]) => boolean,
): number =>
  bars.filter((tones) => holds(tones)).length / Math.max(1, bars.length);

/**
 * How hard `line` is to sing back, 0 for not at all: it goes mostly by step,
 * turns back after a leap, keeps within a voice's range, has one high point,
 * and neither says one thing only nor never the same thing twice.
 */
export function hardship(line: Line, scale: Scale, bar: number): number {
  const pitches = line.map(({ scaleDegree }) => pitchAt(scale, scaleDegree));
  const leaps = pitches.slice(1).map((pitch, n) => pitch - (pitches[n] ?? 0));
  const sizes = leaps.map((leap) => Math.abs(leap));
  const [low, high] = [Math.min(...pitches), Math.max(...pitches)];
  const unturned = leaps.filter((leap, n) => {
    const next = leaps[n + 1] ?? 0;
    return Math.abs(leap) > 5 && next * leap > 0 && Math.abs(next) > 2;
  });
  const tops = pitches.filter((pitch) => pitch === high).length;
  const heard = new Set(line.map(({ scaleDegree }) => roundTo(scaleDegree, 7)));
  const still = sizes.filter((size) => size === 0).length / sizes.length;

  const bars = barsOf(line, bar);
  const said = new Set(
    bars.map((tones) =>
      tones
        .map(({ onset: at, scaleDegree }) => [at % bar, scaleDegree].join(':'))
        .join(' '),
    ),
  );
  const flat = shareOf(
    bars,
    (tones) =>
      tones.length > 3 &&
      new Set(tones.map(({ scaleDegree }) => scaleDegree)).size < 3,
  );
  const even = shareOf(
    bars,
    (tones) => new Set(tones.map(({ stepsLong }) => stepsLong)).size < 2,
  );
  return (
    2 * outside(mean(sizes), 1.6, 3.2) +
    0.5 * outside(Math.max(...sizes), 3, 9) +
    0.8 * unturned.length +
    0.35 * outside(high - low, 8, 15) +
    0.25 * outside(tops, 1, 3) +
    0.8 * outside(heard.size, 4, 7) +
    4 * outside(said.size / Math.max(1, bars.length), 0.45, 0.8) +
    5 * outside(still, 0, 0.25) +
    6 * flat +
    1.5 * outside(even, 0, 0.4) +
    0.4 * outside(line.length / Math.max(1, bars.length), 2.5, 7)
  );
}
