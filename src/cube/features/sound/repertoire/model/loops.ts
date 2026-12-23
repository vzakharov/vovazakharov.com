import {
  chance,
  dying,
  filterOf,
  folded,
  type Loop,
  noiseOf,
  type Resonant,
  ringing,
  type Struck,
} from '../../dsp';

/** Seconds of a loop's tail laid over its head. */
const FOLD = 0.4;

/** Times a second a paper flame changes its shape, all at once. */
const FLIPS = 8;

/** Crackles a second. */
const CRACKLES = 16;

/**
 * Burning as cut-out paper would: no roar, only dry crackles, and the flutter
 * of the flames going from one shape to the next a few times a second.
 */
export function paperFire(seed: number, rate: number): Loop {
  const noise = noiseOf(seed);
  const crisp = filterOf('high', rate);
  const flap = filterOf('band', rate);
  let snap = 0;
  let snapped = 0.02;
  let flipped = 0;
  return folded(6, FOLD, rate, (i) => {
    if (chance(noise) < CRACKLES / rate) {
      snap = 0.4 + 2.6 * chance(noise) ** 4;
      snapped = 0.008 + 0.03 * chance(noise);
    }
    snap *= Math.exp(-6.9 / (snapped * rate));
    const along = ((i * FLIPS) / rate) % 1;
    if (i % Math.round(rate / FLIPS) === 0) flipped = 0.3 + 0.7 * chance(noise);
    // A stiff sheet slaps over, then hangs.
    const flutter = flipped * (dying(along, 0.9) + 0.12);
    return (
      1.3 * crisp(noise() * snap, 2300, 0.8) +
      0.5 * flap(noise(), 620, 0.8) * flutter
    );
  });
}

/** Seconds of a match burning before it comes round. */
const MATCH_ROUND = 5;

/** A match burning in the fingers: a breath of flame, and hardly a crackle. */
export function matchFlame(seed: number, rate: number): Loop {
  const noise = noiseOf(seed);
  const body = filterOf('low', rate);
  const slow = filterOf('low', rate);
  const crisp = filterOf('high', rate);
  let snap = 0;
  return folded(MATCH_ROUND, FOLD, rate, () => {
    if (chance(noise) < 1.6 / rate) snap = 0.3 + 0.5 * chance(noise);
    snap *= Math.exp(-6.9 / (0.012 * rate));
    const wavers = 1 + 14 * slow(noise(), 6, 0.7);
    return (
      1.4 * body(noise(), 380, 0.7) * wavers + crisp(noise() * snap, 2600, 0.8)
    );
  });
}

/** Something drops of water fall on. */
type Struckable = Resonant & {
  /** Drops a second heard one by one. */
  drops: number;
  /** The sheet of water under them: its pitch, and how loud. */
  sheet: { hz: number; force: number };
};

const TILE: Struckable = {
  drops: 70,
  modes: [
    { hz: 3400, dies: 0.012, force: 0.7 },
    { hz: 2300, dies: 0.016, force: 0.6 },
    { hz: 4700, dies: 0.009, force: 0.5 },
  ],
  sheet: { hz: 5200, force: 0.9 },
};

const SOMEBODY: Struckable = {
  drops: 90,
  modes: [
    { hz: 420, dies: 0.03, force: 1 },
    { hz: 690, dies: 0.022, force: 0.9 },
    { hz: 1050, dies: 0.016, force: 0.7 },
  ],
  sheet: { hz: 1500, force: 0.8 },
};

/** Drops sounding at once at most: an old one is done by then. */
const VOICES = 6;

const falling =
  ({ drops, modes, sheet }: Struckable) =>
  (seed: number, rate: number): Loop => {
    const noise = noiseOf(seed);
    const spray = filterOf('band', rate);
    const gurgle = filterOf('low', rate);
    const sounding: Array<{ began: number; force: number; mode: Struck }> = [];
    return folded(5, FOLD, rate, (i) => {
      if (chance(noise) < drops / rate) {
        const mode = modes[Math.floor(chance(noise) * modes.length)];
        if (mode !== undefined) {
          const { hz } = mode;
          sounding.push({
            began: i,
            force: chance(noise) ** 2,
            mode: { ...mode, hz: hz * (0.8 + 0.4 * chance(noise)) },
          });
        }
        if (sounding.length > VOICES) sounding.shift();
      }
      let drummed = 0;
      for (const { began, force, mode } of sounding) {
        drummed += force * ringing(mode, (i - began) / rate);
      }
      const white = noise();
      return (
        drummed +
        sheet.force * spray(white, sheet.hz, 0.5) +
        0.35 * gurgle(white, 300, 0.8)
      );
    });
  };

/** A shower falling on the floor, and on whoever stands under it. */
export const waterOnTile = falling(TILE);
export const waterOnBody = falling(SOMEBODY);
