/**
 * A world's climate at sea level, solved once per world on a coarse grid:
 * the part of climate that needs to know what lies upwind. Air is carried by
 * the prevailing wind of each solstice and mixed with its neighbours; over the
 * sea it takes the water's temperature and moisture, over land it drifts
 * toward the land's own seasons, so a coast downwind of an ocean is mild and an
 * interior is hot and cold by turns; it rains out what the belt, rising
 * ground and cooling make it drop, and carries the rest on, so land far
 * downwind of any sea, or behind high ground, is dry.
 */
import { clamp01 } from '@/scene/shared/lib/ease';
import type { Gridded } from '@/scene/shared/lib/plane';

import { latLonToUnit, type Vec3 } from '@/island/shared/globe';

import {
  beltRainRate,
  columnLongitude,
  currentAnomaly,
  KM_PER_DEGREE,
  landSwing,
  LAPSE,
  rowLatitude,
  saturation,
  seaSwing,
  subsidence,
  windAt,
  wrappedColumn,
  zonalTemperature,
} from '../../circulation';
import { basinEastness, convergenceByColumn, warmSeaward } from './basins';
import { descentOf } from './descent';
import { reliefOf } from './relief';

/**
 * The channels each cell holds, in order: the air's temperature reduced to sea
 * level, °C, at the June and the December solstice, and the rain over the half
 * year centred on each, millimetres a year: the mean of the solstice's rate and
 * the equinoxes', so a belt crossing a place between the solstices rains there.
 */
export const CLIMATE_CHANNELS = [
  'airJune',
  'airDecember',
  'rainJune',
  'rainDecember',
] as const;

/** A world's solved climate: `CLIMATE_CHANNELS.length` values per cell. */
export type ClimateTable = Gridded & { values: Float32Array };

/** Metres above the sea over a direction, negative offshore. */
export type ClimateGround = (p: Vec3) => number;

/** The rates below are per this many km of the air's travel. */
const REFERENCE_KM = KM_PER_DEGREE;
/** The air's travel the solve covers, at full wind, km. */
const TRAVEL_KM = 13_000;
/**
 * Rain per unit of moisture rained out per reference step, mm a year: the
 * water a column saturated at 25 °C holds (about 50 mm) carried at a mean
 * 5 m/s, spread over the step.
 */
const RAIN_MM = 70_000;
/** Ice cooling the summer air over it by reflecting the sun, °C. */
const ICE_COOLING = 10;
/** Sea water freezes at this, °C. */
const SEA_FREEZES = -1.8;
/** Melting ice holds the air above it at this through the summer, °C. */
const ICE_MELTS = 0;
/** Ice lies on land whose year's mean air falls from the first to the second, °C. */
const ICE_SHEET = [-9, -15] as const;
/** The share of supersaturation that falls in one step, the rest the next. */
const CONDENSED = 0.3;
/** Sinking air cuts the rain by up to this share, reached at descent `1 / SINKING_GAIN`. */
const SINKING_DRIES = 1;
const SINKING_GAIN = 6;
/** The subtropical highs cut the rain by up to this share. */
const SUBSIDENCE_DRIES = 0.95;

/** Each per-step rate's value per reference step. */
const RATES = {
  seaAir: 0.5,
  landAir: 0.1,
  seaMoisture: 0.35,
  marine: 0.5,
  marineInland: 0.25,
  mixing: 0.15,
  subsided: 0.2,
} as const;
/** The share of rain on land that the ground gives back to the air. */
const RECYCLED = 0.75;
/** Rising this many metres over a step would rain out all the air holds. */
const UPSLOPE_METRES = 2500;
/** Falling this many metres over a step cuts the rain to 1/e. */
const DOWNSLOPE_METRES = 700;

type Geography = Gridded & {
  land: Uint8Array;
  height: Float32Array;
  /** `height` as the air feels it: ranges, not single hills. */
  relief: Float32Array;
  eastness: Float32Array;
  /** Each land cell's nearness to a warm sea equatorward of it, as `warmSeaward` gives it. */
  seaward: Float32Array;
};

/** Where each cell's air was one step ago: four cells and their weights. */
type Upwind = { cells: Int32Array; weights: Float32Array };

/** How far the equinox opens the high to the monsoon, and how much more a basin's west side does. */
const EQUINOX_OPENING = [0.3, 4] as const;

/**
 * How far `season` opens the subtropical high to the monsoon at a place, 0
 * to 1: its summer wholly, the equinox a little, and more on a basin's west
 * side, where the warm current keeps the sea air coming in spring and autumn,
 * as over East China.
 */
const opening = (season: number, summer: number, eastness: number) =>
  season === 0
    ? Math.min(1, EQUINOX_OPENING[0] + EQUINOX_OPENING[1] * clamp01(-eastness))
    : summer;

function upwindOf(
  geo: Geography,
  itcz: Float32Array,
  season: number,
): Upwind {
  const { rows, columns, eastness, seaward } = geo;
  const cells = new Int32Array(rows * columns * 4);
  const weights = new Float32Array(rows * columns * 4);
  for (let i = 0; i < rows; i += 1) {
    const lat = rowLatitude(geo, i);
    const across = Math.max(0.1, Math.cos((lat * Math.PI) / 180));
    const summer = Math.max(0, season * Math.sign(lat));
    for (let j = 0; j < columns; j += 1) {
      const n = i * columns + j;
      const [east, north] = windAt(
        lat,
        itcz[j] ?? 0,
        eastness[n] ?? 0,
        opening(season, summer, eastness[n] ?? 0) * (seaward[n] ?? 0),
      );
      const r = Math.min(rows - 1, Math.max(0, i + north));
      const c =
        j - Math.max(-columns / 4, Math.min(columns / 4, east / across));
      const i0 = Math.min(rows - 2, Math.floor(r));
      const s = r - i0;
      const j0 = Math.floor(c);
      const t = c - j0;
      const w0 = wrappedColumn(geo, j0);
      const w1 = wrappedColumn(geo, j0 + 1);
      cells.set(
        [
          i0 * columns + w0,
          i0 * columns + w1,
          (i0 + 1) * columns + w0,
          (i0 + 1) * columns + w1,
        ],
        4 * n,
      );
      weights.set([(1 - s) * (1 - t), (1 - s) * t, s * (1 - t), s * t], 4 * n);
    }
  }
  return { cells, weights };
}

const carried = (field: Float32Array, { cells, weights }: Upwind, n: number) =>
  (weights[4 * n] ?? 0) * (field[cells[4 * n] ?? 0] ?? 0) +
  (weights[4 * n + 1] ?? 0) * (field[cells[4 * n + 1] ?? 0] ?? 0) +
  (weights[4 * n + 2] ?? 0) * (field[cells[4 * n + 2] ?? 0] ?? 0) +
  (weights[4 * n + 3] ?? 0) * (field[cells[4 * n + 3] ?? 0] ?? 0);

/** The mean of a cell's four neighbours, rows held at the poles. */
function neighbours(field: Float32Array, grid: Gridded, n: number) {
  const { rows, columns } = grid;
  const i = Math.floor(n / columns);
  const j = n - i * columns;
  const row = i * columns;
  return (
    0.25 *
    ((field[row + ((j + 1) % columns)] ?? 0) +
      (field[row + ((j + columns - 1) % columns)] ?? 0) +
      (field[Math.max(0, i - 1) * columns + j] ?? 0) +
      (field[Math.min(rows - 1, i + 1) * columns + j] ?? 0))
  );
}

/** What the first solve leaves the second: where ice lies and air sinks. */
type Feedback = { ice: Float32Array; descent: Float32Array };

/** What each cell's air is drawn toward in one season, at sea level. */
function targets(
  geo: Geography,
  itcz: Float32Array,
  season: number,
  { ice, descent }: Feedback,
) {
  const { rows, columns, land, eastness, seaward } = geo;
  const air = new Float32Array(rows * columns);
  const moisture = new Float32Array(rows * columns);
  const marine = new Float32Array(rows * columns);
  const rate = new Float32Array(rows * columns);
  const subsided = new Float32Array(rows * columns);
  for (let i = 0; i < rows; i += 1) {
    const lat = rowLatitude(geo, i);
    const summer = season * Math.sign(lat);
    const landAir = zonalTemperature(lat) + summer * landSwing(lat);
    for (let j = 0; j < columns; j += 1) {
      const n = i * columns + j;
      subsided[n] = subsidence(
        lat,
        opening(season, summer, eastness[n] ?? 0),
        eastness[n] ?? 0,
        seaward[n] ?? 0,
      );
      rate[n] =
        beltRainRate(lat, itcz[j] ?? 0) *
        (1 - SINKING_DRIES * clamp01(SINKING_GAIN * (descent[n] ?? 0))) *
        (1 - SUBSIDENCE_DRIES * (subsided[n] ?? 0));
      const cooled = landAir - (summer > 0 ? ICE_COOLING * (ice[n] ?? 0) : 0);
      if (land[n] === 1) {
        air[n] = cooled;
        continue;
      }
      const anomaly = currentAnomaly(lat, eastness[n] ?? 0);
      const sea = Math.min(
        30,
        zonalTemperature(lat) + anomaly + summer * seaSwing(lat),
      );
      const frozen = sea < SEA_FREEZES;
      air[n] = frozen ? Math.min(ICE_MELTS, cooled) : sea;
      moisture[n] = 0.9 * saturation(air[n] ?? 0) * (frozen ? 0.3 : 1);
      marine[n] = frozen ? 0 : clamp01(-anomaly / 4);
    }
  }
  return { air, moisture, marine, rate, subsided };
}

/** One season's sea-level air and rain, carried `steps` steps. */
function solveSeason(
  geo: Geography,
  season: number,
  itcz: Float32Array,
  feedback: Feedback,
  scale: number,
  steps: number,
) {
  const size = geo.rows * geo.columns;
  const upwind = upwindOf(geo, itcz, season);
  const goal = targets(geo, itcz, season, feedback);
  const per = (rate: number) => 1 - (1 - rate) ** scale;
  const step = {
    seaAir: per(RATES.seaAir),
    landAir: per(RATES.landAir),
    seaMoisture: per(RATES.seaMoisture),
    marine: per(RATES.marine),
    marineInland: per(RATES.marineInland),
    mixing: per(RATES.mixing),
  };
  const drying = Float32Array.from(goal.subsided, (s) =>
    per(RATES.subsided * s ** 2),
  );
  const rise = new Float32Array(size);
  for (let n = 0; n < size; n += 1)
    rise[n] = (geo.relief[n] ?? 0) - carried(geo.relief, upwind, n);
  let air = Float32Array.from(goal.air);
  let moisture = Float32Array.from(goal.moisture);
  let marine = Float32Array.from(goal.marine);
  let nextAir = new Float32Array(size);
  let nextMoisture = new Float32Array(size);
  let nextMarine = new Float32Array(size);
  const rain = new Float32Array(size);
  const mixed = (field: Float32Array, n: number) =>
    (1 - step.mixing) * carried(field, upwind, n) +
    step.mixing * neighbours(field, geo, n);
  for (let k = 0; k < steps; k += 1) {
    for (let n = 0; n < size; n += 1) {
      const onLand = geo.land[n] === 1;
      let t = mixed(air, n);
      let q = mixed(moisture, n);
      let m = mixed(marine, n);
      const goalAir = goal.air[n] ?? 0;
      t += (goalAir - t) * (onLand ? step.landAir : step.seaAir);
      if (onLand) {
        m *= 1 - step.marineInland;
        q *= 1 - (drying[n] ?? 0);
      } else {
        q += ((goal.moisture[n] ?? 0) - q) * step.seaMoisture;
        m += ((goal.marine[n] ?? 0) - m) * step.marine;
      }
      const up = rise[n] ?? 0;
      const lifted =
        per((goal.rate[n] ?? 0) * (1 - 0.85 * m)) +
        Math.max(0, up) / UPSLOPE_METRES;
      const rate =
        Math.min(0.9, lifted) * Math.exp(Math.min(0, up) / DOWNSLOPE_METRES);
      const surface = t - LAPSE * (geo.relief[n] ?? 0);
      const excess = Math.max(0, q - 0.95 * saturation(surface));
      const falls = rate * (q - excess) + CONDENSED * excess;
      q -= onLand ? falls * (1 - RECYCLED) : falls;
      rain[n] = (RAIN_MM * falls) / scale;
      nextAir[n] = t;
      nextMoisture[n] = Math.max(0, q);
      nextMarine[n] = m;
    }
    [air, nextAir] = [nextAir, air];
    [moisture, nextMoisture] = [nextMoisture, moisture];
    [marine, nextMarine] = [nextMarine, marine];
  }
  return { air, rain };
}

/**
 * The share of permanent ice over each land cell, from a season pair's air:
 * where snow lies most of the year, its glare keeps the summer from melting it.
 */
function iceOf(geo: Geography, june: Float32Array, december: Float32Array) {
  const [from, to] = ICE_SHEET;
  return Float32Array.from(june, (a, n) => {
    if (geo.land[n] !== 1) return 0;
    const mean = 0.5 * (a + (december[n] ?? 0)) - LAPSE * (geo.height[n] ?? 0);
    return clamp01((from - mean) / (from - to));
  });
}

/**
 * World `ground`'s climate table on cells `cellDegrees` across: deterministic,
 * a pure function of the ground. Solved twice, the second time with the air
 * over the first solve's ice cooled by it, so ice holds where it formed, and
 * with the rain cut where the first solve's monsoons make the air sink.
 */
export function buildClimate(
  ground: ClimateGround,
  cellDegrees = 1,
): ClimateTable {
  const rows = Math.round(180 / cellDegrees);
  const grid: Gridded = { rows, columns: 2 * rows };
  const { columns } = grid;
  const land = new Uint8Array(rows * columns);
  const height = new Float32Array(rows * columns);
  for (let i = 0; i < rows; i += 1) {
    const lat = (rowLatitude(grid, i) * Math.PI) / 180;
    for (let j = 0; j < columns; j += 1) {
      const lon = (columnLongitude(grid, j) * Math.PI) / 180;
      const h = ground(latLonToUnit({ lat, lon }));
      land[i * columns + j] = h > 0 ? 1 : 0;
      height[i * columns + j] = Math.max(0, h);
    }
  }
  const relief = reliefOf(grid, height);
  const eastness = basinEastness(grid, land, relief);
  const geo: Geography = {
    ...grid,
    land,
    height,
    relief,
    eastness,
    seaward: warmSeaward(grid, land, eastness),
  };
  const [itczJune, itczDecember] = convergenceByColumn(grid, land);
  const scale = (KM_PER_DEGREE * (180 / rows)) / REFERENCE_KM;
  const steps = Math.round(TRAVEL_KM / (scale * REFERENCE_KM));
  const itczEquinox = Float32Array.from(
    itczJune,
    (north, j) => 0.5 * (north + (itczDecember[j] ?? 0)),
  );
  const none = new Float32Array(rows * columns);
  const first = { ice: none, descent: none };
  let june = solveSeason(geo, 1, itczJune, first, scale, steps);
  let december = solveSeason(geo, -1, itczDecember, first, scale, steps);
  const ice = iceOf(geo, june.air, december.air);
  const juneDescent = descentOf(grid, june.rain);
  const decemberDescent = descentOf(grid, december.rain);
  june = solveSeason(
    geo,
    1,
    itczJune,
    { ice, descent: juneDescent },
    scale,
    steps,
  );
  december = solveSeason(
    geo,
    -1,
    itczDecember,
    { ice, descent: decemberDescent },
    scale,
    steps,
  );
  const equinox = solveSeason(
    geo,
    0,
    itczEquinox,
    { ice, descent: none },
    scale,
    steps,
  );
  const values = new Float32Array(rows * columns * CLIMATE_CHANNELS.length);
  for (let n = 0; n < rows * columns; n += 1) {
    const between = equinox.rain[n] ?? 0;
    values.set(
      [
        june.air[n] ?? 0,
        december.air[n] ?? 0,
        0.5 * ((june.rain[n] ?? 0) + between),
        0.5 * ((december.rain[n] ?? 0) + between),
      ],
      n * CLIMATE_CHANNELS.length,
    );
  }
  return { ...grid, values };
}
