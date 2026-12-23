import { clamp01 } from '@/scene/shared/lib/ease';

import {
  chance,
  CYCLE,
  dying,
  filterOf,
  noiseOf,
  ringing,
  sampled,
  type Struck,
  swell,
} from '../../dsp';

/** A match against the side of its box, or against another match. */
const STICK: readonly Struck[] = [
  { hz: 1750, dies: 0.014, force: 0.6 },
  { hz: 3100, dies: 0.009, force: 0.4 },
];

/** Seconds of a box being shaken, and the two shakes in them. */
const SHAKEN = 0.62;
const SHAKES = [0.06, 0.3] as const;

/**
 * A matchbox taken and given a shake, `full` from 0 (the last match) to 1. A
 * full one is one short dull crunch each way, its matches having nowhere to
 * go; an emptier one is fewer of them, each on its own, brighter and longer on
 * the way across.
 */
export function matchbox(
  full: number,
  seed: number,
  rate: number,
): Float32Array<ArrayBuffer> {
  const packed = clamp01(full);
  const noise = noiseOf(seed);
  const count = Math.round(2 + 26 * packed ** 0.7);
  const spread = 0.17 - 0.11 * packed;
  const hits = SHAKES.flatMap((shake) =>
    Array.from({ length: count }, () => ({
      at: shake + spread * chance(noise) ** 0.8,
      tune: (0.8 + 0.5 * chance(noise)) * (1.15 - 0.4 * packed),
      force: (0.5 + 0.5 * chance(noise)) / (1 + 0.07 * count),
    })),
  );
  const card = filterOf('band', rate);
  const fingers = filterOf('band', rate);
  return sampled(SHAKEN, rate, (t) => {
    let sticks = 0;
    let knocks = 0;
    for (const { at, tune, force } of hits) {
      const since = t - at;
      if (since < 0 || since > 0.05) continue;
      knocks += force * dying(since, 0.012);
      for (const mode of STICK) sticks += force * ringing(mode, since, tune);
    }
    const box = card(noise() * knocks, 780 - 260 * packed, 1.6);
    const taken = fingers(noise(), 2600, 0.8) * swell(t / 0.09);
    return 1.5 * sticks + 2.6 * box + 0.35 * taken;
  });
}

/** Seconds a match's head is dragged along the box. */
const DRAGGED = 0.17;

/** Seconds of a strike that comes to nothing, and of one that catches. */
const FAILED = 0.42;
const CAUGHT = 1.5;

/** How far into the drag the head catches, in seconds. */
const CATCHES_AT = 0.12;

/**
 * A match dragged along its box. One that fails is the scratch and a crumb or
 * two of its head falling off. One that `catches` spits, flares up with a soft
 * thump of air, and settles to the small flutter of a flame.
 */
export function strike(
  catches: boolean,
  seed: number,
  rate: number,
): Float32Array<ArrayBuffer> {
  const noise = noiseOf(seed);
  const tune = 1 + 0.12 * noise();
  const rasp = filterOf('band', rate);
  const spit = filterOf('high', rate);
  const flare = filterOf('band', rate);
  const body = filterOf('low', rate);
  const crumbs = [0.22, 0.29].map((at) => at + 0.03 * noise());
  let grain = 0;
  return sampled(catches ? CAUGHT : FAILED, rate, (t) => {
    const x = t / DRAGGED;
    // The grit of the strip goes by, faster as the hand gets going.
    grain += (150 + 420 * clamp01(x)) / rate;
    const grit = 0.35 + 0.65 * (Math.sin(CYCLE * grain) > 0.2 ? 1 : 0);
    const scratched =
      2.2 *
      rasp(noise(), tune * (2600 + 2400 * clamp01(x)), 1.4) *
      grit *
      swell(0.06 + 0.94 * x) ** 0.5;
    if (!catches) {
      const fell = crumbs.reduce((sum, at) => sum + dying(t - at, 0.006), 0);
      return scratched + 0.5 * spit(noise() * fell, 2400, 0.8);
    }
    const since = t - CATCHES_AT;
    if (since < 0) return scratched;
    const rise = Math.min(1, since / 0.05);
    const spat = spit(noise(), 4200, 0.7) * dying(since, 0.5);
    const flared =
      flare(noise(), 700 + 1900 * dying(since, 0.6), 0.6) * dying(since, 0.9);
    const thump =
      Math.sin(CYCLE * 92 * since) * dying(since, 0.16) +
      2 * body(noise(), 240, 0.7) * dying(since, 0.35);
    const flutter =
      0.09 * (1 + Math.sin(CYCLE * 9 * since + 3 * Math.sin(CYCLE * 2.3 * t)));
    const burning =
      flutter * swell(since / (CAUGHT - CATCHES_AT)) * 3 * noise();
    return (
      scratched +
      rise * (0.9 * spat + 1.6 * flared + 0.55 * thump) +
      body(burning, 900, 0.7)
    );
  });
}

/** A match blown out: lips, a short breath, and the thread of smoke after it. */
export function blowOut(seed: number, rate: number): Float32Array<ArrayBuffer> {
  const noise = noiseOf(seed);
  const lips = filterOf('band', rate);
  const air = filterOf('low', rate);
  const smoke = filterOf('high', rate);
  return sampled(0.6, rate, (t) => {
    const x = t / 0.3;
    const blown = swell(0.1 + 0.9 * x) ** 0.7;
    const breath =
      1.6 * lips(noise(), 1500 - 700 * clamp01(x), 0.9) +
      air(noise(), 420, 0.7);
    return blown * breath + 0.1 * smoke(noise(), 5200, 0.8) * swell(t / 0.6);
  });
}
