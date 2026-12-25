import { clamp01 } from '@/scene/shared/lib/ease';

import type { Rendering } from '@/cube/shared/lib/rendering';

import {
  chance,
  CYCLE,
  dying,
  dyingEach,
  filterOf,
  noiseOf,
  sampling,
  swell,
} from '../../dsp';

/** Paper taking all at once: a breath of air drawn in, and its first crackles. */
export function ignition(seed: number, rate: number): Rendering {
  const noise = noiseOf(seed);
  const gulp = filterOf('low', rate);
  const sheet = filterOf('band', rate);
  const crisp = filterOf('high', rate);
  return sampling(0.8, rate, (t) => {
    const x = t / 0.55;
    const rush = swell(0.04 + 0.96 * x);
    const crackle = chance(noise) < 30 / rate ? 6 * noise() : 0;
    return (
      3 * gulp(noise(), 160 + 420 * clamp01(x), 0.8) * rush +
      0.9 * sheet(noise(), 900 + 1500 * clamp01(x), 0.7) * rush +
      crisp(crackle, 2600, 0.8) * clamp01((0.8 - t) / 0.2)
    );
  });
}

/** Seconds of steam. */
const STEAMS = 3.2;

/**
 * A fire put out by a shower: the first drops spitting, then a long hiss of
 * steam sinking in pitch, broken up as the last of the flames give in.
 */
export function hiss(seed: number, rate: number): Rendering {
  const noise = noiseOf(seed);
  const steam = filterOf('band', rate);
  const spit = filterOf('high', rate);
  let gutter = 1;
  let spat = 0;
  return sampling(STEAMS, rate, (t, i) => {
    const x = t / STEAMS;
    // It gutters in steps, as the flames themselves are drawn.
    if (i % Math.round(rate / 11) === 0) gutter = 1 - 0.75 * chance(noise) * x;
    if (chance(noise) < (22 * (1 - x) ** 2) / rate) spat = 1;
    spat *= dyingEach(0.03, rate);
    const rise = Math.min(1, t / 0.02);
    return (
      rise *
      (1.9 *
        steam(noise(), 6800 - 4200 * x, 0.6) *
        gutter *
        dying(t, 1.6 * STEAMS) +
        0.9 * spit(noise() * spat, 3000, 0.8)) *
      clamp01((1 - x) / 0.3)
    );
  });
}

/** Hertz of the squeal under the face, no two an interval anybody would sing. */
const SQUEAL = [987, 1053, 1131, 1517, 1629, 2210] as const;

/** Seconds it lasts, and how fast it shakes, in hertz. */
const STING = 0.85;
const SHAKES_AT = 58;

/**
 * A face appearing where there was none: everything at once on the first
 * sample a player could flinch at — a blow under it, and hard plastic squealing
 * as it is pulled into an expression — and then cut, not faded.
 */
export function stinger(seed: number, rate: number): Rendering {
  const noise = noiseOf(seed);
  const tune = 1 + 0.05 * noise();
  const breath = filterOf('band', rate);
  const phases = SQUEAL.map(() => chance(noise));
  return sampling(STING, rate, (t) => {
    const x = t / STING;
    const pull = tune * (1 + 0.22 * x * x);
    let squeal = 0;
    for (const [n, hz] of SQUEAL.entries()) {
      const phase = (phases[n] ?? 0) + (hz * pull) / rate;
      phases[n] = phase % 1;
      squeal += Math.sin(CYCLE * phase + 1.4 * Math.sin(CYCLE * phase));
    }
    const shaken = 0.62 + 0.38 * Math.sin(CYCLE * SHAKES_AT * t);
    const attack = Math.min(1, t / 0.003);
    const blow = 1.3 * Math.sin(CYCLE * 51 * t) * dying(t, 0.5);
    const gasped =
      1.6 * breath(noise(), 2900, 0.6) * (0.35 + 0.65 * dying(t, 0.3));
    return (
      attack * (0.42 * squeal * shaken * (0.65 + 0.35 * x) + blow + gasped)
    );
  });
}

/** Seconds a match takes to go out by itself. */
const DIES = 0.7;

/** A match burnt down: the flame ducks twice, is gone, and one last spit. */
export function burntDown(seed: number, rate: number): Rendering {
  const noise = noiseOf(seed);
  const flame = filterOf('low', rate);
  const spit = filterOf('high', rate);
  const smoke = filterOf('band', rate);
  const ducks = [0.13, 0.27 + 0.04 * chance(noise)] as const;
  const out = ducks[1] + 0.06;
  return sampling(DIES, rate, (t) => {
    let flutter = clamp01((out - t) / 0.05);
    for (const at of ducks) flutter *= 1 - 0.85 * dying(Math.abs(t - at), 0.09);
    return (
      1.6 * flame(noise(), 420, 0.8) * flutter +
      1.4 * spit(noise() * dying(t - out, 0.02), 3200, 0.8) +
      0.12 * smoke(noise(), 2400, 0.7) * dying(t - out, 0.5)
    );
  });
}
