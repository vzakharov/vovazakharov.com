import type { Deck, Samples, Sounding } from './deck';

/** Seconds something cut takes to fall silent. */
const CUT = 0.004;

/** What was put on a tape: when, and until when at the latest. */
export type Put = { samples: Samples; begins: number; ends: number };

/** A stretch of time. */
type Stretch = { begins: number; ends: number };

/** A deck that is wound on by hand and kept: for a figure that is played again, and for whoever measures. */
export type Tape = Deck & {
  /** Sets its clock on to `at`. */
  wind: (at: number) => void;
  puts: readonly Put[];
  /** All that is on it, up to `seconds`. */
  mixed: (seconds: number) => Samples;
};

/** How much is let through at `t` of what is silenced for `hushes`. */
function openAt(hushes: readonly Stretch[], t: number): number {
  for (const { begins: from, ends: until } of hushes) {
    if (t >= from && t < until) return Math.max(0, 1 - (t - from) / CUT);
  }
  return 1;
}

export function tapeOf(rate: number): Tape {
  const puts: Put[] = [];
  /** What each of the tune's was put on, by its channel. */
  const channels = new Map<Put, number>();
  const hushes = new Map<number, Stretch[]>();
  let clock = 0;
  const put = (samples: Samples, at: number): [Put, Sounding] => {
    const it = { samples, begins: at, ends: Number.POSITIVE_INFINITY };
    puts.push(it);
    const cut = (until: number): void => {
      it.ends = Math.min(it.ends, until);
    };
    return [it, { cut }];
  };
  return {
    clock: () => clock,
    tune: (channel, samples, at) => {
      const [it, sounding] = put(samples, at);
      channels.set(it, channel);
      return sounding;
    },
    over: (samples, at) => put(samples, at)[1],
    hush: (channel, from, until) => {
      const all = hushes.get(channel) ?? [];
      const last = all.at(-1);
      if (last !== undefined) last.ends = Math.min(last.ends, from);
      hushes.set(channel, [...all, { begins: from, ends: until }]);
    },
    stop: () => {
      for (const it of puts) it.ends = Math.min(it.ends, clock);
    },
    wind: (at) => {
      clock = at;
    },
    puts,
    mixed: (seconds) => {
      const mix = new Float32Array(Math.ceil(seconds * rate));
      for (const it of puts) {
        const { samples, begins: at, ends: until } = it;
        const first = Math.round(at * rate);
        const hushed = (hushes.get(channels.get(it) ?? -1) ?? []).filter(
          (hush) => hush.ends > at && hush.begins < at + samples.length / rate,
        );
        for (const [i, sample] of samples.entries()) {
          const slot = first + i;
          const t = slot / rate;
          if (t >= until + CUT || slot >= mix.length) break;
          const left = t < until ? 1 : 1 - (t - until) / CUT;
          mix[slot] = (mix[slot] ?? 0) + sample * left * openAt(hushed, t);
        }
      }
      return mix;
    },
  };
}
