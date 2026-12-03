/**
 * The planet's circulation as functions of latitude alone, in degrees: the
 * zonal temperature, the year's swing, the wind belts and how readily each
 * belt rains. Arithmetic only, so each ports to WGSL as it stands. Every world
 * shares them — one radius, one sun, one tilt.
 */
import { clamp01 } from '@/scene/shared/lib/ease';

const DEGREE = Math.PI / 180;

/** How fast air cools with height, °C per metre. */
export const LAPSE = 0.0065;

/** A bell of height 1 at `centre`, falling to 1/e at `width` from it. */
const bump = (x: number, centre: number, width: number): number =>
  Math.exp(-(((x - centre) / width) ** 2));

const sinAbs = (lat: number) => Math.abs(Math.sin(lat * DEGREE));

/**
 * The year's mean air temperature at sea level along latitude `lat`, °C: flat
 * through the tropics, steepest in the middle latitudes, −22 at a pole.
 */
export const zonalTemperature = (lat: number): number => {
  const s2 = sinAbs(lat) ** 2;
  return 27 - 20 * s2 - 29 * s2 ** 3;
};

/**
 * Half the year's swing of air over land far from any sea, °C: a degree at the
 * equator, where the sun's height barely changes, to 26 at a pole.
 */
export const landSwing = (lat: number): number => 1 + 25 * sinAbs(lat) ** 1.5;

/** Half the year's swing of the sea's surface, °C: water stores the summer. */
export const seaSwing = (lat: number): number => 0.5 + 6 * sinAbs(lat) ** 2;

/**
 * How much the sea's surface stands off its latitude's temperature, °C, at
 * `eastness` (`−1` the west side of an ocean, `+1` the east side): currents
 * run equatorward and cold along a basin's east side in the subtropics, so
 * California, Peru, Namibia and West Australia face cold water, and poleward
 * and warm along its east side in the high latitudes, which warms Europe and
 * Alaska; the west side has the gyre's other half.
 */
export const currentAnomaly = (lat: number, eastness: number): number => {
  const a = Math.abs(lat);
  return eastness * (5 * bump(a, 57, 12) - 6 * bump(a, 24, 12));
};

/**
 * Where the rains of the tropics meet in season `season` (`+1` the northern
 * summer, `−1` the southern), degrees: pulled into the summer hemisphere,
 * further where the land there (`landShare`, 0 to 1, of the tropical band at
 * that longitude) heats up, which is the monsoon.
 */
export const convergenceLatitude = (season: number, landShare: number) =>
  season * (5 + 30 * clamp01(landShare));

/**
 * The furthest the rain belt follows the convergence from the equator,
 * degrees: past it the air meeting over hot land is too dry to rain, so the
 * monsoon's rain lies equatorward of its wind's turn, as over the Sahara.
 */
const RAIN_REACH = 15;

/** How far the belts at `lat` follow the convergence: whole at the equator, half at a pole. */
const follows = (lat: number) => 1 - (0.5 * Math.abs(lat)) / 90;

/**
 * The latitude the wind belts read at `lat` when the tropics' convergence is
 * at `itcz`: the belts follow it, less toward the poles, and read 0 at the
 * convergence itself.
 */
const beltLatitude = (lat: number, itcz: number): number =>
  lat - (itcz * follows(lat)) / follows(itcz);

/**
 * How far past the convergence the monsoon's westerly reaches before the
 * trades take over, degrees: the turn is a trough some degrees wide, not a line.
 */
const MONSOON_OVERSHOOT = 5;

/** The surface wind, east and north, at most about 1. */
export type Wind = readonly [east: number, north: number];

/**
 * The prevailing surface wind at `lat` with the convergence at `itcz`, and
 * `eastness` as `currentAnomaly` reads it: easterly trades blowing toward the
 * convergence, westerlies between 30° and 60° from it blowing poleward, polar
 * easterlies past them. Air crossing the equator toward a convergence pulled
 * into the summer hemisphere turns westerly, the monsoon's south-west wind.
 * The subtropical highs' flanks bend the trades: equatorward along a
 * basin's east side, poleward along its west.
 */
export function windAt(lat: number, itcz: number, eastness: number): Wind {
  const y = beltLatitude(lat, itcz);
  const a = Math.min(90, Math.abs(y));
  const side = y >= 0 ? 1 : -1;
  let east: number;
  let north: number;
  if (a < 30) {
    const s = Math.sin((Math.PI * a) / 30);
    const across =
      clamp01((lat * Math.sign(itcz)) / 4) *
      clamp01(
        (Math.abs(itcz) + MONSOON_OVERSHOOT - Math.abs(lat)) /
          MONSOON_OVERSHOOT,
      );
    east = -s + across * 1.8 * s;
    north = -side * 0.5 * Math.sqrt(s);
  } else if (a < 60) {
    const s = Math.sin((Math.PI * (a - 30)) / 30);
    east = s;
    north = side * 0.25 * s;
  } else {
    const s = 0.5 * Math.sin((Math.PI * (a - 60)) / 30);
    east = -s;
    north = -side * 0.3 * s;
  }
  const flank = bump(a, 28, 10);
  north -= side * 0.7 * eastness * flank;
  east *= 1 - 0.6 * Math.max(0, eastness) * flank;
  return [east, north];
}

/**
 * How readily air at `lat` rains out what it carries, per 111 km it travels,
 * with the convergence at `itcz`: most where the trades meet and lift, again
 * along the westerlies' storm track, least under the subtropical highs, whose
 * sinking air dries the horse latitudes.
 */
export function beltRainRate(lat: number, itcz: number): number {
  const y = beltLatitude(
    lat,
    Math.max(-RAIN_REACH, Math.min(RAIN_REACH, itcz)),
  );
  const a = Math.abs(y);
  const lifting = 0.025 + 0.02 * bump(y, 0, 10) + 0.015 * bump(a, 52, 12);
  return lifting * (1 - 0.8 * bump(a, 26, 9));
}

/**
 * How much the subtropical highs' sinking air bears on `lat`, 0 to 1, with
 * `summer` `+1` in its hemisphere's summer and `eastness` as `currentAnomaly`
 * reads it: whole round 25° on a basin's east side and the land behind it,
 * which holds the deserts there through the year; weaker in summer, and on a
 * basin's west side, where the high's flank brings sea air.
 */
export const subsidence = (
  lat: number,
  summer: number,
  eastness: number,
): number =>
  (1 - 0.3 * Math.max(0, summer)) *
  bump(Math.abs(lat), 25, 6) *
  (1 - 0.7 * clamp01(-eastness));

/**
 * The most water air at `temperature` °C holds, as a share of what it holds at
 * 25 °C: Clausius–Clapeyron's 6.5% per degree, so cold air is dry air.
 */
export const saturation = (temperature: number): number =>
  Math.exp(0.065 * (temperature - 25));
