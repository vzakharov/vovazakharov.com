import { smoothstep } from '@/scene/shared/lib/ease';

import { noise, resonator } from '@/sound/shared/signal';

import type { Dice } from '../../speaking';

/** What is left to chance from one sample to the next in a throat rolled with `dice`. */
export const noiseOf = (dice: Dice): (() => number) =>
  noise(Math.floor(dice('noise') * 2 ** 32));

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

/** How far past holding a note folds are, 0 to 1. */
export type Wild = { wild: number };

/** The note folds are at: how many times a second they shut, and how badly. */
export type Beating = Wild & { beating: number };

/** What folds are put through. */
export type Strain = Beating & { halved: number; gusts: number };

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

/** Resonances one after another, as a throat has them: `count` of them, each told its hertz and its width by its number. */
export function cavity(rate: number, count: number) {
  const filters = Array.from({ length: count }, () => resonator(rate));
  return {
    tune: (n: number, hertz: number, width: number) => {
      filters[n]?.tune(hertz, width);
    },
    run: (sample: number): number => {
      let through = sample;
      for (const filter of filters) through = filter.run(through);
      return through;
    },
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
  const { tune, run } = cavity(rate, WIDE.length);
  return {
    run,
    shape: (opened: number, strays: number) => {
      for (const [n, [wide, width]] of WIDE.entries()) {
        const shut = SHUT[n];
        const hertz =
          shut === undefined
            ? wide * tract
            : (shut + (wide - shut) * opened) * (1 + 0.07 * strays);
        tune(n, hertz, width);
      }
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
