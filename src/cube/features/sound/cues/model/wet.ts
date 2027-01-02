import type { Stamped } from '@/kernel/shared/typings';

import {
  chance,
  CYCLE,
  dying,
  filterOf,
  noiseOf,
  sampled,
  type Struck,
  swell,
} from '../../dsp';
import { splash } from './splash';

/** Air let go under water: when, and the note it makes. */
type Blown = Struck & Stamped;

/** `bubbles` at second `t`, each going up as it gets away by so many of its notes a second. */
function blown(bubbles: readonly Blown[], t: number, rises: number): number {
  let sum = 0;
  for (const { at, hz, force, dies } of bubbles) {
    const since = t - at;
    if (since < 0 || since > 7 * dies) continue;
    // It is a moment in being let go.
    const opens = 1 - dying(since, 0.006);
    const cycles = hz * since * (1 + (rises / 2) * since);
    sum += force * opens * Math.sin(CYCLE * cycles) * dying(since, dies);
  }
  return sum;
}

/** Seconds a wet step is heard for, and when in that its weight is down and it lets go of the floor. */
const SQUELCH = { seconds: 0.42, down: 0.02, lets: 0.24 };

/** A shoe full of water stood on: its sole, what is in it pressed from toe to heel, and the air it sucks back in. */
export function squelch(seed: number, rate: number): Float32Array<ArrayBuffer> {
  const noise = noiseOf(seed);
  const tune = 1 + 0.16 * noise();
  const { seconds, down, lets } = SQUELCH;
  const [sole, pressed, sucked] = [
    filterOf('low', rate),
    filterOf('band', rate),
    filterOf('band', rate),
  ];
  const bubbles = Array.from(
    { length: 4 },
    (_, nth): Blown => ({
      at: lets + 0.032 * nth + 0.02 * chance(noise),
      hz: tune * (430 + 360 * chance(noise)),
      force: 0.22 + 0.2 * chance(noise),
      dies: 0.022,
    }),
  );
  let rough = 0;
  return sampled(seconds, rate, (t) => {
    const white = noise();
    rough += (white - rough) * (260 / rate);
    const since = Math.max(0, t - down);
    const thump = 2.1 * sole(white, 150 * tune, 0.9) * dying(since, 0.05);
    const press = swell(since / 0.2);
    const pull = swell((t - lets + 0.05) / 0.17);
    const grain = 0.35 + 3.4 * Math.abs(rough);
    return (
      (t < down ? t / down : 1) *
      (thump +
        1.5 * press * grain * pressed(white, tune * (620 + 900 * since), 3) +
        1.7 *
          pull *
          grain *
          sucked(white, tune * (900 + 3400 * (t - lets)), 4) +
        0.8 * blown(bubbles, t, 3))
    );
  });
}

/** Seconds of a mouthful of air let go under water, or of water taken in. */
const GLUG_SECONDS = 0.75;

/** A throat with water in it: three or four big bubbles one after another, each higher than the last. */
export function glug(seed: number, rate: number): Float32Array<ArrayBuffer> {
  const noise = noiseOf(seed);
  const low = 150 + 90 * chance(noise);
  const count = 3 + Math.floor(2 * chance(noise));
  const throat = filterOf('band', rate);
  const bubbles = Array.from(
    { length: count },
    (_, nth): Blown => ({
      at: 0.015 + 0.135 * nth + 0.025 * chance(noise),
      hz: low * (1 + 0.19 * nth + 0.08 * chance(noise)),
      force: 0.75 - 0.11 * nth,
      dies: 0.05,
    }),
  );
  return sampled(GLUG_SECONDS, rate, (t) => {
    const sung = blown(bubbles, t, 5);
    const wet = throat(0.25 * noise() * Math.abs(sung), 760, 1.4);
    return 0.8 * (sung + 1.4 * wet);
  });
}

/** Water let fall on a hard floor out of something not very big. */
export const slop = (seed: number, rate: number): Float32Array<ArrayBuffer> =>
  splash(0.48, seed, rate);

/** Seconds of a mouthful of air where there ought to have been water, and when in that the mouth is shut on it. */
const GASP = { seconds: 0.62, shuts: 0.4 };

/** A small wet mouth opened wide for nothing but air: a hoarse breath in, and its lips coming to on that. */
export function gasp(seed: number, rate: number): Float32Array<ArrayBuffer> {
  const noise = noiseOf(seed);
  const tune = 1 + 0.14 * noise();
  const { seconds, shuts } = GASP;
  const [throat, mouth] = [filterOf('band', rate), filterOf('band', rate)];
  const lips: readonly Blown[] = [
    { at: shuts, hz: 340 * tune, force: 0.5, dies: 0.03 },
    { at: shuts + 0.07, hz: 520 * tune, force: 0.22, dies: 0.02 },
  ];
  return sampled(seconds, rate, (t) => {
    const x = Math.min(1, t / shuts);
    const white = noise();
    const rasps = 0.7 + 0.3 * Math.sin(CYCLE * (31 + 20 * x) * t);
    const breath =
      throat(white, tune * (700 + 900 * x), 5) +
      0.7 * mouth(white, tune * (1900 + 1300 * x), 7);
    return 1.5 * swell(x) ** 0.7 * rasps * breath + blown(lips, t, 4);
  });
}
