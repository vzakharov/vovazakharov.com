import { pitchAt, roundTo, type Scale } from '../lib/scale';
import type { Line } from './motif';

const mean = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);

/** How far `value` is outside `[least, most]`. */
const outside = (value: number, least: number, most: number): number =>
  Math.max(0, least - value, value - most);

/**
 * How hard `line` is to sing back, 0 for not at all: it goes mostly by step,
 * turns back after a leap, keeps within a voice's range, has one high point,
 * and neither says one thing only nor never the same thing twice.
 */
export function hardship(line: Line, scale: Scale, bar: number): number {
  const pitches = line.map(({ degree }) => pitchAt(scale, degree));
  const leaps = pitches.slice(1).map((pitch, n) => pitch - (pitches[n] ?? 0));
  const sizes = leaps.map((leap) => Math.abs(leap));
  const [low, high] = [Math.min(...pitches), Math.max(...pitches)];
  const unturned = leaps.filter((leap, n) => {
    const next = leaps[n + 1] ?? 0;
    return Math.abs(leap) > 5 && next * leap > 0 && Math.abs(next) > 2;
  });
  const tops = pitches.filter((pitch) => pitch === high).length;
  const heard = new Set(line.map(({ degree }) => roundTo(degree, 7)));
  const bars = new Map<number, string>();
  for (const [n, { at, long }] of line.entries()) {
    const nth = Math.floor(at / bar);
    bars.set(
      nth,
      `${bars.get(nth) ?? ''}${String(at % bar)}:${String(long)}:${String(pitches[n])} `,
    );
  }
  const distinct = new Set(bars.values()).size / Math.max(1, bars.size);
  const still = sizes.filter((size) => size === 0).length / sizes.length;
  return (
    2 * outside(mean(sizes), 1.6, 3.2) +
    0.5 * outside(Math.max(...sizes), 3, 9) +
    0.8 * unturned.length +
    0.35 * outside(high - low, 8, 15) +
    0.25 * outside(tops, 1, 3) +
    0.8 * outside(heard.size, 4, 7) +
    4 * outside(distinct, 0.45, 0.8) +
    5 * outside(still, 0, 0.3) +
    0.4 * outside(line.length / Math.max(1, bars.size), 2.5, 7)
  );
}
