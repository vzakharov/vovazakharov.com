import type { Deck, Samples, Sounding } from './deck';

/** Seconds something cut takes to fall silent. */
const CUT = 0.004;

/** What was put on a tape: when, until when at the latest, and on which channel of the tune. */
type Put = {
  samples: Samples;
  at: number;
  until: number;
  channel: number | null;
};

/** A deck that is wound on by hand and kept, for a figure made once and for whoever measures. */
export type Tape = Deck & {
  /** Sets its clock on to `at`. */
  wind: (at: number) => void;
  /** All that is on it, up to `seconds`. */
  mixed: (seconds: number) => Samples;
};

export function tapeOf(rate: number): Tape {
  const puts: Put[] = [];
  const hushes = new Map<number, Array<{ from: number; until: number }>>();
  let clock = 0;
  const put = (
    samples: Samples,
    at: number,
    channel: number | null,
  ): Sounding => {
    const it = { samples, at, until: Number.POSITIVE_INFINITY, channel };
    puts.push(it);
    return {
      cut: (until) => {
        it.until = Math.min(it.until, until);
      },
    };
  };
  /** How much of a channel of the tune is let through at `t`. */
  const openAt = (channel: number | null, t: number): number => {
    if (channel === null) return 1;
    for (const { from, until } of hushes.get(channel) ?? []) {
      if (t >= from && t < until) return Math.max(0, 1 - (t - from) / CUT);
    }
    return 1;
  };
  return {
    rate,
    now: () => clock,
    tune: (channel, samples, at) => put(samples, at, channel),
    over: (samples, at) => put(samples, at, null),
    hush: (channel, from, until) => {
      const all = hushes.get(channel) ?? [];
      const last = all.at(-1);
      if (last !== undefined) last.until = Math.min(last.until, from);
      hushes.set(channel, [...all, { from, until }]);
    },
    stop: () => {
      for (const it of puts) it.until = Math.min(it.until, clock);
    },
    wind: (at) => {
      clock = at;
    },
    mixed: (seconds) => {
      const mix = new Float32Array(Math.ceil(seconds * rate));
      for (const { samples, at, until, channel } of puts) {
        const from = Math.round(at * rate);
        for (const [i, sample] of samples.entries()) {
          const t = (from + i) / rate;
          if (t >= until + CUT) break;
          const left = t < until ? 1 : 1 - (t - until) / CUT;
          const slot = from + i;
          if (slot < 0 || slot >= mix.length) continue;
          mix[slot] = (mix[slot] ?? 0) + sample * left * openAt(channel, t);
        }
      }
      return mix;
    },
  };
}
