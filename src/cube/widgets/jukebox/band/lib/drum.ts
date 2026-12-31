import { filterOf, noise } from '@/sound/shared/signal';

import type { Drum } from '../config/drums';

/** How a set of drums is tuned: by how much higher, and how much longer it rings. */
export type Tuning = { higher: number; longer: number };

const goneBy = (t: number, seconds: number): number =>
  Math.exp((-6.9 * t) / seconds);

/** Seconds a drum is heard for. */
const lastsOf = ({ tones = [], airs = [], metal, again = [] }: Drum): number =>
  Math.max(
    ...tones.map((tone) => tone[3]),
    ...airs.map((air) => air[4] + air[5]),
    metal?.[4] ?? 0,
  ) + (again.at(-1) ?? 0);

/** One blow on `drum`, tuned to `tuning`. */
export function drumBeat(
  drum: Drum,
  { higher, longer }: Tuning,
  rate: number,
): Float32Array {
  const samples = new Float32Array(Math.ceil(lastsOf(drum) * longer * rate));
  const { tones = [], airs = [], metal, again = [] } = drum;
  const add = (at: number, more: number): void => {
    samples[at] = (samples[at] ?? 0) + more;
  };
  for (const [from, to, loud, seconds] of tones) {
    const lasts = seconds * longer;
    let turned = 0;
    for (let i = 0; i < Math.min(samples.length, lasts * rate); i += 1) {
      const t = i / rate;
      // A skin is hit tight and comes down to its pitch at once.
      const hz = higher * (to + (from - to) * Math.exp(-t / (0.09 * lasts)));
      turned += (2 * Math.PI * hz) / rate;
      add(i, loud * goneBy(t, lasts) * Math.sin(turned));
    }
  }
  for (const [n, [loud, pass, hz, q, comes, goes]] of airs.entries()) {
    const lasts = goes * longer;
    for (const [nth, after] of [0, ...again].entries()) {
      const [hisses, through] = [
        noise(1 + 31 * n + 7 * nth + Math.round(hz)),
        filterOf(pass, rate),
      ];
      const begins = Math.floor(after * rate);
      const until = Math.min(samples.length - begins, (comes + lasts) * rate);
      // Only the last of several hands to land leaves a tail.
      const own = nth === again.length ? lasts : lasts * 0.2;
      for (let i = 0; i < until; i += 1) {
        const t = i / rate;
        const lit = t < comes ? t / comes : goneBy(t - comes, own);
        add(begins + i, 2 * loud * lit * through(hisses(), hz * higher, q));
      }
    }
  }
  if (metal !== undefined) {
    const [count, from, to, loud, seconds] = metal;
    const strewn = noise(count * 97 + Math.round(from));
    for (let n = 0; n < count; n += 1) {
      const share = (n + 0.5 + 0.45 * strewn()) / count;
      const hz = higher * from * (to / from) ** share;
      if (hz > rate * 0.45) continue;
      const lasts = seconds * longer * (1.1 - 0.6 * share);
      const force = (loud * (1 + 0.6 * strewn())) / Math.sqrt(count);
      const turn = (2 * Math.PI * hz) / rate;
      const fades = 10 ** (-3 / (lasts * rate));
      const [back, over] = [2 * fades * Math.cos(turn), fades * fades];
      let [last, now] = [0, force * Math.sin(turn)];
      for (let i = 0; i < samples.length; i += 1) {
        add(i, now);
        const next = back * now - over * last;
        last = now;
        now = next;
      }
    }
  }
  return samples;
}
