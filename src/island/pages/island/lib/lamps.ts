import type { Lamps, SkyFill, Sunlit } from '@/island/shared/frame';
import { dot, type Vec3 } from '@/island/shared/globe';

import { lightThrough, tintOf } from './air';
import { DAY_ABOVE, daylight, NIGHT_BELOW, SUN_ELEVATION } from './day';
import { linearOf, type Rgb } from './land-colour';
import { eyeKeeps, intensityFor } from './sun';

export const SUN_COLOUR = 0xff_f2_dc;
/** Moonlight, cool against the sun's warm white. */
export const MOON_COLOUR = 0xb4_c4_e8;
/**
 * The full moon's share of what the opening's sun lays on level ground, each
 * material's alike, so the waterline keeps its match by night.
 */
export const MOON_SHARE = 0.1;

/** What the sun lays on level land: the land's exposure, bright and unclipped on its greens. */
export const LAND_IRRADIANCE = 2.7;
/** What the sun lays on the level sea, which keeps its colour at that. */
export const SEA_IRRADIANCE = 1.58;

/** The sky's fill on level ground by day, which both materials take alike. */
export const SKY_INTENSITY = 0.9;
/**
 * The sky's fill by night, in a moonlit blue: with the moon, level ground at
 * midnight keeps about a quarter of its day light — dim, cool and readable,
 * never black.
 */
export const NIGHT_SKY_INTENSITY = 0.35;
export const SKY_COLOUR = 0xc4_dc_ff;
export const NIGHT_SKY_COLOUR = 0x60_70_a0;
/** What the ground under a surface fills it with from below, sRGB. */
export const GROUND_FILL_COLOUR = 0x40_34_2a;

const dimmed = ([r, g, b]: Rgb, by: number): Rgb => [r * by, g * by, b * by];

/**
 * The sky's fill between night and day, which the frame block hands the
 * shaders so they take it wherever they light, and `lampsAt` takes at the eye.
 */
const SKY_FILL: SkyFill = {
  below: NIGHT_BELOW,
  above: DAY_ABOVE,
  day: { colour: linearOf(SKY_COLOUR), strength: SKY_INTENSITY },
  night: { colour: linearOf(NIGHT_SKY_COLOUR), strength: NIGHT_SKY_INTENSITY },
};

/** `SKY_FILL` where it is `day` of daylight. */
function skyFillAt(day: number): Rgb {
  const { night, day: full } = SKY_FILL;
  const [nr, ng, nb] = night.colour;
  const [dr, dg, db] = full.colour;
  return dimmed(
    [nr + (dr - nr) * day, ng + (dg - ng) * day, nb + (db - nb) * day],
    night.strength + (full.strength - night.strength) * day,
  );
}

/**
 * The lamps over an eye `height` metres up under `up`, and the daylight
 * there: the sun in its colour after the air it crossed to the eye — warm
 * when low, out once set — and dimmed as the eye adapts to it climbing; the
 * moon; and the sky's fill, turning to a moonlit blue by night. The sun and
 * the moon are per unit of what a surface has the opening's sun lay on level
 * ground: `LAND_IRRADIANCE` for land, `SEA_IRRADIANCE` for the sea.
 */
export function lampsAt(
  { sun }: Sunlit,
  up: Vec3,
  height: number,
): { lamps: Lamps; day: number; skyFill: SkyFill } {
  const sine = dot(sun, up);
  const [r, g, b] = tintOf(lightThrough(sine, height));
  const [sr, sg, sb] = linearOf(SUN_COLOUR);
  const strength =
    eyeKeeps(sine, SUN_ELEVATION) * intensityFor(1, SUN_ELEVATION);
  const day = daylight(sun, up);
  const fill =
    NIGHT_SKY_INTENSITY + (SKY_INTENSITY - NIGHT_SKY_INTENSITY) * day;
  return {
    day,
    skyFill: SKY_FILL,
    lamps: {
      sun: dimmed([r * sr, g * sg, b * sb], strength),
      moon: dimmed(linearOf(MOON_COLOUR), MOON_SHARE),
      sky: skyFillAt(day),
      ground: dimmed(linearOf(GROUND_FILL_COLOUR), fill),
    },
  };
}
