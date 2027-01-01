import { clamp01 } from '@/scene/shared/lib/ease';

import {
  filterOf,
  levelled,
  noise,
  resonator,
  share,
} from '@/sound/shared/signal';

import type { Amp, Plucked } from './kinds';

/** What the pick leaves on a string `long` samples round: a burst with nothing in it over `bright`, less what a pluck `at` a share of the string leaves out. */
function pluck(
  long: number,
  { brightTo, pluckedAt }: Plucked,
  rate: number,
  seed: number,
): Float32Array {
  const random = noise(seed);
  const by = share(brightTo, rate);
  const raw = new Float32Array(long);
  let [one, other] = [0, 0];
  // Twice round, for the filter to have forgotten where it began.
  for (let i = 0; i < 2 * long; i += 1) {
    one += by * (random() - one);
    other += by * (one - other);
    if (i >= long) raw[i - long] = other;
  }
  let mean = 0;
  for (const sample of raw) mean += sample / long;
  const back = Math.max(1, Math.round(pluckedAt * long));
  return raw.map(
    (sample, i) =>
      sample - mean - 0.9 * ((raw[(i - back + long) % long] ?? 0) - mean),
  );
}

/** One string at `hertz` on top of what `samples` has: a wave going round, duller each time. */
function string(
  samples: Float32Array,
  voice: Plucked,
  hertz: number,
  rate: number,
  seed: number,
): void {
  const { rings, dulls } = voice;
  const round = rate / hertz;
  const long = Math.max(2, Math.floor(round - dulls - 0.2));
  const over = round - dulls - long;
  const bends = (1 - over) / (1 + over);
  const lasts = rings * (196 / hertz) ** 0.45;
  const keeps = 10 ** (-3 / (hertz * lasts));
  const line = pluck(long, voice, rate, seed);
  let [before, cameIn, wentOut] = [0, 0, 0];
  let at = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const now = line[at] ?? 0;
    samples[i] = (samples[i] ?? 0) + now;
    const duller = keeps * ((1 - dulls) * now + dulls * before);
    before = now;
    const tuned = bends * duller + cameIn - bends * wentOut;
    [cameIn, wentOut] = [duller, tuned];
    line[at] = tuned;
    at = at + 1 === long ? 0 : at + 1;
  }
}

/** How many times finer than what is heard the drive works, for what it adds over the top not to fold back down. */
const FINER = 2;

/** Seconds a finger takes to get its tremble going. */
const SETS_IN = 0.25;

/** `strings` as a finger that trembles on them bends them. */
function wobbled(
  strings: Float32Array,
  [hz, cents, after]: NonNullable<Amp['vibrato']>,
  rate: number,
): Float32Array {
  // So many samples early or late make so many cents at a tremble's steepest.
  const far = ((2 ** (cents / 1200) - 1) * rate) / (2 * Math.PI * hz);
  return strings.map((_, i) => {
    const t = i / rate;
    const deep = far * clamp01((t - after) / SETS_IN);
    const at = Math.max(0, i - deep * (1 + Math.sin(2 * Math.PI * hz * t)));
    const n = Math.floor(at);
    const one = strings[n] ?? 0;
    return one + (at - n) * ((strings[n + 1] ?? one) - one);
  });
}

/**
 * What `strings` plays at a rate it is given, through `amp`: driven until its
 * tops are flat, all its strings at once, so that they growl at one another,
 * and heard from the box in front of it.
 */
function amped(
  strings: (rate: number) => Float32Array,
  amp: Amp,
  rate: number,
): Float32Array {
  const fine = rate * FINER;
  const { pushed, box, vibrato } = amp;
  const [from, to] = box;
  const dry = levelled(strings(fine), Infinity, 1);
  const played = vibrato === undefined ? dry : wobbled(dry, vibrato, fine);
  // A string's bottom is taken out before the drive, or it is all that is left.
  const tight = filterOf('high', fine);
  const [low, high, higher] = [
    filterOf('high', fine),
    filterOf('low', fine),
    filterOf('low', fine),
  ];
  const lean = 0.25;
  const heard = new Float32Array(Math.floor(played.length / FINER));
  for (const [i, sample] of played.entries()) {
    const over = pushed * tight(sample, 1.6 * from, 0.7) + lean;
    const flat = Math.tanh(over) - Math.tanh(lean);
    const boxed = higher(high(low(flat, from, 0.9), to, 0.54), to, 1.3);
    if (i % FINER === 0) heard[i / FINER] = boxed;
  }
  return heard;
}

/** A note of `voice` at `hertz`, left to ring for `seconds`. */
export function pluckedNote(
  voice: Plucked,
  hertz: number,
  seconds: number,
  rate: number,
): Float32Array {
  const strings = (at: number): Float32Array => {
    const plucks = new Float32Array(Math.ceil(seconds * at));
    for (const [n, cents] of voice.courses.entries()) {
      const seed = Math.round(hertz * 13) + 101 * n;
      string(plucks, voice, hertz * 2 ** (cents / 1200), at, seed);
    }
    return plucks;
  };
  const { amp, body } = voice;
  const samples = amp === undefined ? strings(rate) : amped(strings, amp, rate);
  if (body.length === 0) return samples;
  const dry = [...samples];
  for (const [hz, gain, width] of body) {
    const rung = resonator(rate);
    rung.tune(hz, width);
    // At its own pitch a resonance is as many times louder as it is narrow.
    const by = (gain * 2 * width) / hz;
    for (let i = 0; i < samples.length; i += 1) {
      samples[i] = (samples[i] ?? 0) + by * rung.run(dry[i] ?? 0);
    }
  }
  return samples;
}
