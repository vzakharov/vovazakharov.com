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

/** Seconds a box takes to slide open, and when its one match shifts in it. */
const SLID = 0.34;
const OPENED = 0.5;
const SHIFTS = [
  { at: 0.19, force: 0.4 },
  { at: SLID, force: 0.9 },
  { at: SLID + 0.055, force: 0.35 },
] as const;

/**
 * A matchbox slid open on the single match in it: card rubbing along card to a
 * soft stop, and the match ticking against the end of its tray.
 */
export function matchbox(
  seed: number,
  rate: number,
): Float32Array<ArrayBuffer> {
  const noise = noiseOf(seed);
  const tune = 0.95 + 0.1 * chance(noise);
  const rub = filterOf('band', rate);
  const tray = filterOf('band', rate);
  return sampled(OPENED, rate, (t) => {
    const x = clamp01(t / SLID);
    // Card sticks a little as it goes.
    const catching = 0.75 + 0.25 * Math.sin(CYCLE * 31 * t);
    const slide = rub(noise(), tune * (1300 + 900 * x), 0.9) * swell(x);
    const stop = tray(noise() * dying(t - SLID, 0.025), 620, 1.4);
    let ticks = 0;
    for (const { at, force } of SHIFTS) {
      for (const mode of STICK) ticks += force * ringing(mode, t - at, tune);
    }
    return 0.8 * catching * slide + 2 * stop + 0.8 * ticks;
  });
}

/** Seconds of a match being picked up, and when each end of it leaves. */
const PICKED = 0.24;
const LIFTS = [
  { at: 0.02, force: 0.8 },
  { at: 0.075, force: 0.5 },
  { at: 0.13, force: 0.9 },
] as const;

/** A match picked up off a hard surface: rolled against it, nipped and lifted. */
export function matchFound(
  seed: number,
  rate: number,
): Float32Array<ArrayBuffer> {
  const noise = noiseOf(seed);
  const ticks = LIFTS.map(({ at, force }) => ({
    at: at + 0.012 * chance(noise),
    tune: 1.2 + 0.4 * chance(noise),
    force,
  }));
  const fingers = filterOf('band', rate);
  return sampled(PICKED, rate, (t) => {
    let sticks = 0;
    for (const { at, tune, force } of ticks) {
      for (const mode of STICK) sticks += force * ringing(mode, t - at, tune);
    }
    return sticks + 0.25 * fingers(noise(), 3000, 0.8) * swell(t / PICKED);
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
