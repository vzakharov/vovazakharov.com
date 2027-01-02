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

/** Seconds a rubber sole squeaks for as it is turned on. */
const SQUEAK_SECONDS = 0.19;

/**
 * A rubber sole turned on a hard floor: it sticks and slips fast enough to sing,
 * up in pitch as it is let go, with a grain of the floor in it.
 */
export function squeak(seed: number, rate: number): Float32Array<ArrayBuffer> {
  const noise = noiseOf(seed);
  const tune = 1 + 0.14 * noise();
  const bend = 0.25 + 0.25 * chance(noise);
  const rubber = filterOf('band', rate);
  let phase = 0;
  let wander = 0;
  return sampled(SQUEAK_SECONDS, rate, (t) => {
    const x = t / SQUEAK_SECONDS;
    wander += (noise() - wander) * (90 / rate);
    phase += (tune * 980 * (1 + bend * x * x) * (1 + 0.5 * wander)) / rate;
    const slipping = 2 * (phase % 1) - 1;
    const sung =
      rubber(slipping + 0.25 * noise(), 2100 * tune, 2.2) +
      0.35 * Math.sin(CYCLE * phase);
    return 0.8 * swell(x) ** 0.5 * sung;
  });
}

/** What a big hollow sole answers the floor with. */
const SOLE: readonly Struck[] = [
  { hz: 118, dies: 0.11, force: 0.8 },
  { hz: 243, dies: 0.06, force: 0.4 },
];

/** A big flat sole slapped down: the heel of it, and the toe just after. */
export function slap(seed: number, rate: number): Float32Array<ArrayBuffer> {
  const noise = noiseOf(seed);
  const tune = 1 + 0.1 * noise();
  const toe = 0.016 + 0.01 * chance(noise);
  const flat = filterOf('band', rate);
  return sampled(0.2, rate, (t) => {
    const air = dying(t, 0.035) + 0.8 * dying(t - toe, 0.045);
    const clapped = flat(noise() * air, 1050 * tune, 0.7);
    const sole = SOLE.reduce(
      (sum, partial) => sum + ringing(partial, t - toe / 2, tune),
      0,
    );
    return 1.5 * clapped + 0.7 * sole;
  });
}

/** A panel of sheet metal, its partials in no scale. */
const PANEL: readonly Struck[] = [
  { hz: 92, dies: 0.5, force: 0.6 },
  { hz: 217, dies: 1.5, force: 0.45 },
  { hz: 389, dies: 1.3, force: 0.34 },
  { hz: 641, dies: 0.9, force: 0.24 },
  { hz: 1130, dies: 0.4, force: 0.16 },
  { hz: 1790, dies: 0.28, force: 0.12 },
];

/** Seconds from one rattle of a kicked panel to the next, and how many there are. */
const RATTLES = { every: 0.062, count: 5 } as const;

/** A panel of sheet metal kicked: the blow, its ring, and it rattling where it is screwed on. */
export function clang(seed: number, rate: number): Float32Array<ArrayBuffer> {
  const noise = noiseOf(seed);
  const tune = 1 + 0.12 * noise();
  const loose = Array.from({ length: RATTLES.count }, (_, nth) => ({
    at: RATTLES.every * (nth + 1 + 0.3 * noise()),
    force: 0.5 * 0.62 ** nth,
  }));
  const tin = filterOf('band', rate);
  return sampled(0.95, rate, (t) => {
    const rung = PANEL.reduce(
      (sum, partial) => sum + ringing(partial, t, tune),
      0,
    );
    const rattled = loose.reduce(
      (sum, { at, force }) => sum + force * dying(t - at, 0.02),
      dying(t, 0.03),
    );
    return 0.7 * rung + 1.1 * tin(noise() * rattled, 2300 * tune, 1.1);
  });
}

/** Seconds between two clicks of a tongue. */
const TUT_EVERY = 0.21;

/** A tongue clicked off the teeth, twice or three times over, the last of them the sharpest. */
export function tut(seed: number, rate: number): Float32Array<ArrayBuffer> {
  const noise = noiseOf(seed);
  const tune = 1 + 0.12 * noise();
  const count = 2 + Math.floor(2 * chance(noise));
  const clicks = Array.from({ length: count }, (_, nth) => ({
    at: 0.01 + TUT_EVERY * nth + 0.02 * chance(noise),
    force: nth === count - 1 ? 1 : 0.65,
  }));
  const teeth = filterOf('band', rate);
  const mouth = filterOf('band', rate);
  return sampled(count * TUT_EVERY + 0.03, rate, (t) => {
    const sucked = clicks.reduce(
      (sum, { at, force }) => sum + force * dying(t - at, 0.009),
      0,
    );
    const air = noise() * sucked;
    return 2.6 * teeth(air, 3300 * tune, 3) + 2.2 * mouth(air, 1500 * tune, 5);
  });
}

/** Seconds a huff takes. */
const HUFF_SECONDS = 0.55;

/** Air let go through the nose by somebody who has had enough, with the beginning of a voice in it. */
export function huff(seed: number, rate: number): Float32Array<ArrayBuffer> {
  const noise = noiseOf(seed);
  const tune = 1 + 0.1 * noise();
  const nose = filterOf('band', rate);
  const throat = filterOf('low', rate);
  let phase = 0;
  return sampled(HUFF_SECONDS, rate, (t) => {
    const x = t / HUFF_SECONDS;
    const pushed = Math.min(1, t / 0.035) * dying(t, 0.62);
    const air = noise();
    phase = (phase + (tune * (262 - 110 * x)) / rate) % 1;
    const voiced = throat(2 * phase - 1, 620 * tune, 1.2) * dying(t, 0.3);
    return (
      pushed * (1.9 * nose(air, tune * (1900 - 900 * x), 1.3) + 0.55 * voiced)
    );
  });
}
