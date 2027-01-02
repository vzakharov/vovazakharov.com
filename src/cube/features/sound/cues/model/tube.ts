import { clamp01, smooth } from '@/scene/shared/lib/ease';

import {
  chance,
  CYCLE,
  dying,
  filterOf,
  noiseOf,
  ringing,
  sampled,
  type Struck,
} from '../../dsp';

/** Seconds of a tube coming on. */
const LASTS = 1.6;

/** The switch thrown, on a hollow wooden cabinet. */
const SWITCH: readonly Struck[] = [
  { hz: 210, dies: 0.07, force: 0.5 },
  { hz: 1400, dies: 0.012, force: 0.5 },
  { hz: 3300, dies: 0.006, force: 0.3 },
];

/** Sparks a second while the glass takes up its charge, before they thin out. */
const SPARKS = 260;

/** When the picture opens, in seconds, and the whistle of the lines it is drawn in, in hertz. */
const OPENS_AT = 0.34;
const WHISTLE = 7800;

/**
 * An old tube coming on: its switch, the thump of its coil as the beam jumps
 * out of the dark and swings up in pitch while the picture opens, the crackle
 * of the glass taking up its charge, and then a mains hum and the whistle of
 * the lines, both dying away under the game's own sound.
 */
export function tubeOn(seed: number, rate: number): Float32Array<ArrayBuffer> {
  const noise = noiseOf(seed);
  const tune = 0.92 + 0.16 * chance(noise);
  const glass = filterOf('high', rate);
  const coil = filterOf('low', rate);
  let swing = 0;
  return sampled(LASTS, rate, (t) => {
    let switched = 0;
    for (const mode of SWITCH) switched += ringing(mode, t, tune);
    // From a growl to a note, as the beam gets hold of the whole glass.
    const opening = smooth(clamp01((t - 0.06) / OPENS_AT));
    swing += (tune * (46 + 120 * opening ** 2)) / rate;
    const rise = smooth(clamp01((t - 0.02) / 0.05));
    const bwoop =
      (Math.sin(CYCLE * swing) + 0.35 * Math.sin(CYCLE * 2 * swing)) *
      rise *
      (t < OPENS_AT ? 0.55 + 0.45 * opening : dying(t - OPENS_AT, 0.55));
    const thump = coil(noise(), 160, 0.8) * dying(t, 0.3);
    // Ever fewer sparks: each a sample or two, through the glass.
    const isSpark = chance(noise) < (SPARKS / rate) * dying(t - 0.05, 1.3);
    const sparks = isSpark ? noise() : 0;
    const crackle = glass(sparks, 2600, 0.7);
    const hum =
      (Math.sin(CYCLE * 100 * t) + 0.5 * Math.sin(CYCLE * 200 * t)) *
      smooth(clamp01(t / 0.3)) *
      dying(t - 0.5, 2);
    const whistle =
      Math.sin(CYCLE * WHISTLE * t) *
      smooth(clamp01((t - 0.15) / 0.3)) *
      dying(t - 0.6, 1.6);
    return (
      0.6 * switched +
      0.8 * bwoop +
      2 * thump +
      1.6 * crackle +
      0.07 * hum +
      0.02 * whistle
    );
  });
}
