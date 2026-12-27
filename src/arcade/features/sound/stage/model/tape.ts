import type { Ending } from '@/kernel/shared/typings';

import type { Sampled, Samples } from '@/sound/shared/signal';

import type { Deck, Sounding } from './deck';

/** Seconds something cut takes to fall silent. */
const CUT = 0.004;

/** A stretch of a deck's time. */
export type Stretch = Ending & { startsAt: number };

/** What was put on a tape, over by its end at the latest. */
export type Put = Stretch & Sampled;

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
  for (const { startsAt: from, endsAt: until } of hushes) {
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
    const it = { samples, startsAt: at, endsAt: Number.POSITIVE_INFINITY };
    puts.push(it);
    const cut = (until: number): void => {
      it.endsAt = Math.min(it.endsAt, until);
    };
    return [it, { cut }];
  };
  return {
    playhead: () => clock,
    tune: (channel, samples, at) => {
      const [it, sounding] = put(samples, at);
      channels.set(it, channel);
      return sounding;
    },
    over: (samples, at) => put(samples, at)[1],
    hush: (channel, from, until) => {
      const all = hushes.get(channel) ?? [];
      const last = all.at(-1);
      if (last !== undefined) last.endsAt = Math.min(last.endsAt, from);
      hushes.set(channel, [...all, { startsAt: from, endsAt: until }]);
    },
    stop: (at = clock) => {
      for (const it of puts) it.endsAt = Math.min(it.endsAt, at);
    },
    wind: (at) => {
      clock = at;
    },
    puts,
    mixed: (seconds) => {
      const mix = new Float32Array(Math.ceil(seconds * rate));
      for (const it of puts) {
        const { samples, startsAt: at, endsAt: until } = it;
        const first = Math.round(at * rate);
        const hushed = (hushes.get(channels.get(it) ?? -1) ?? []).filter(
          (hush) =>
            hush.endsAt > at && hush.startsAt < at + samples.length / rate,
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
