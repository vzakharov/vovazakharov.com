/**
 * The fixed rates and thresholds of the climate solve. A per-step rate is per
 * reference step: `REFERENCE_KM` of the air's travel, in `climate-table.ts`.
 */

/** The air's travel the solve covers, at full wind, km. */
export const TRAVEL_KM = 13_000;
/**
 * Rain per unit of moisture rained out per reference step, mm a year: the
 * water a column saturated at 25 °C holds (about 50 mm) carried at a mean
 * 5 m/s, spread over the step.
 */
export const RAIN_MM = 70_000;
/** Ice cooling the summer air over it by reflecting the sun, °C. */
export const ICE_COOLING = 10;
/** Sea water freezes at this, °C. */
export const SEA_FREEZES = -1.8;
/** Melting ice holds the air above it at this through the summer, °C. */
export const ICE_MELTS = 0;
/** Ice lies on land whose year's mean air falls from the first to the second, °C. */
export const ICE_SHEET = [-9, -15] as const;
/** The share of supersaturation that falls in one step, the rest the next. */
export const CONDENSED = 0.3;
/** Sinking air cuts the rain by up to this share, reached at descent `1 / SINKING_GAIN`. */
export const SINKING_DRIES = 1;
export const SINKING_GAIN = 6;
/** The subtropical highs cut the rain by up to this share. */
export const SUBSIDENCE_DRIES = 0.95;

/** Each per-step rate's value per reference step. */
export const RATES = {
  seaAir: 0.5,
  landAir: 0.1,
  seaMoisture: 0.35,
  marine: 0.5,
  marineInland: 0.25,
  mixing: 0.15,
  subsided: 0.2,
} as const;
/** The share of rain on land that the ground gives back to the air. */
export const RECYCLED = 0.75;
/** Rising this many metres over a step would rain out all the air holds. */
export const UPSLOPE_METRES = 2500;
/** Falling this many metres over a step cuts the rain to 1/e. */
export const DOWNSLOPE_METRES = 700;
