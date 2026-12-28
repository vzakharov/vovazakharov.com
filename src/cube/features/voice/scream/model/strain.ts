import { smoothstep } from '@/scene/shared/lib/ease';

import { resonator } from '@/sound/shared/signal';

/** A slow stray walk within ±1, `hertz` turns a second. */
export function wander(hertz: number, random: () => number) {
  let from = random();
  let to = random();
  let along = 0;
  return (seconds: number): number => {
    along += hertz * seconds;
    while (along >= 1) {
      along -= 1;
      from = to;
      to = random();
    }
    return from + (to - from) * smoothstep(0, 1, along);
  };
}

/** The shares of a cycle the folds are open for, and snap shut in. */
const PARTED = 0.42;
const SNAP = 0.09;

/** How hard they are pressed together, which is what leans on 2 to 4 kHz. */
const PRESSED = 9;

/** What folds are put through: how often they shut, and how badly. */
type Strain = { beating: number; wild: number; halved: number; gusts: number };

/**
 * Folds driven past what they can do: each cycle its own length and strength
 * the wilder they are, every second one failing as they fall to half pitch,
 * and air torn through whenever they are open.
 */
export function folds(rate: number, random: () => number) {
  let phase = 0;
  let stray = 1;
  let loud = 1;
  let odd = false;
  let before = 0;
  return ({ beating, wild, halved, gusts }: Strain): number => {
    phase += (beating * stray) / rate;
    if (phase >= 1) {
      phase -= Math.floor(phase);
      odd = !odd;
      stray = Math.max(0.4, 1 + (0.012 + 0.3 * wild * wild) * random());
      loud =
        (1 - 0.65 * wild * Math.abs(random())) * (odd ? 1 - 0.75 * halved : 1);
    }
    const flow =
      phase < PARTED
        ? 0.16 * Math.sin((Math.PI * phase) / PARTED)
        : phase < PARTED + SNAP
          ? -Math.sin((Math.PI * (phase - PARTED)) / SNAP)
          : 0;
    const gust = phase < PARTED + SNAP ? 1 : 0.25;
    const sound = loud * flow + random() * gust * (gusts + 0.12 * wild);
    const pressed = sound + PRESSED * (sound - before);
    before = sound;
    return pressed;
  };
}

/** The resonances of a mouth forced wide open, in hertz, and their widths. */
const WIDE = [
  [880, 130],
  [1420, 150],
  [2750, 130],
  [3350, 150],
  [4500, 260],
] as const;

/** The two that make the vowel, in a mouth not yet open, where a cry starts from. */
const SHUT = [480, 1250] as const;

export function mouth(rate: number, tract: number) {
  const filters = WIDE.map(() => resonator(rate));
  return {
    shape: (opened: number, strays: number) => {
      for (const [n, filter] of filters.entries()) {
        const [wide, width] = WIDE[n] ?? WIDE[0];
        const shut = SHUT[n];
        const hertz =
          shut === undefined
            ? wide * tract
            : (shut + (wide - shut) * opened) * (1 + 0.07 * strays);
        filter.tune(hertz, width);
      }
    },
    run: (sample: number): number => {
      let through = sample;
      for (const filter of filters) through = filter.run(through);
      return through;
    },
  };
}

/** Evens out how loud what is given is, so that what follows bites the same. */
export function evened(rate: number) {
  const keep = Math.exp(-1 / (0.03 * rate));
  let power = 0;
  return (sample: number): number => {
    power = keep * power + (1 - keep) * sample * sample;
    return sample / Math.sqrt(power + 1e-9);
  };
}

/** Takes what is too low for a throat out of a sound. */
export function cleared(rate: number) {
  const keep = Math.exp((-2 * Math.PI * 130) / rate);
  let last = 0;
  let out = 0;
  return (sample: number): number => {
    out = keep * (out + sample - last);
    last = sample;
    return out;
  };
}
