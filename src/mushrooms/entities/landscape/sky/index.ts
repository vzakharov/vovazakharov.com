/**
 * The scenery worked out before it is painted: where sun, moon, stars, clouds,
 * rainbow and hills stand, how sky, hills and ground are toned from day to
 * dusk, what a shower does to the sky, and which cloud a tap lands on; and the
 * crickets at dusk. Painting it is `backdrop`'s and `moon`'s; the rain's sound
 * is `shower`'s.
 */

export {
  coloursAt,
  DUSK_TONES,
  GROUND_BANDS,
  GROUND_STOPS,
  groundAt,
  groundRowAt,
  haloReach,
  litSkyAt,
  RANGES,
  ridgeTone,
  skyAt,
  skyGrid,
  type Tones,
  tonesAt,
} from './ui/backdrop-tones';
export { cloudBox, PUFF_REACH, PUFFS } from './ui/cloud-puffs';
export {
  cloudOverMoon,
  duskReach,
  moonAt,
  moonBelow,
  moonUp,
  onTheSun,
  starClear,
  sunOnScreen,
  sunSunk,
  sunUp,
} from './ui/dusk-sky';
export {
  duskStars,
  STAR_BAND,
  STAR_COUNT,
  STAR_RAY_REACH,
  starTexels,
} from './ui/dusk-stars';
export { DuskVoice, morningComes } from './ui/dusk-voice';
export {
  azimuthAt,
  type Azimuthed,
  type Cloud,
  type Clouded,
  type Crest,
  crestAcross,
  crestAt,
  driftedAzimuth,
  OPENING_CLOUD_COUNT,
  placedLeft,
  screenAt,
  shiftOf,
  shownAzimuths,
  skyClouds,
  type WithCrest,
} from './ui/panorama';
export {
  cloudAt,
  cloudDarkness,
  cloudLag,
  DARKEN_LAG_MS,
  nextShowers,
  NO_SHOWERS,
  RAINBOW_DEEPEST,
  RAINBOW_OUT_MS,
  rainbowArc,
  rainbowShown,
  type Showers,
  SUN_DIMMED,
  sunShown,
  WASH_DEEPEST,
  wetnessShown,
} from './ui/rain-sky';
export {
  farRange,
  farSkyline,
  farthestRange,
  farthestSkyline,
  HILL_STEPS,
  hillBands,
  litRidge,
  nearSkyline,
  partedUnderSun,
  PATH_SKIP,
  SEAM_REACH,
  SEAM_STEPS,
  seamCrest,
  seamReach,
  seamTop,
  type SkylineLayout,
} from './ui/skyline';
export {
  type HilledHorizon,
  horizonAt,
  type NearHilled,
  placeSun,
  raysClear,
  type Standing,
  SUN_GLOW_REACH,
  SUN_RAY_REACH,
  type SunControls,
  type SunlitScreen,
  type SunlitSky,
  type Sunned,
  type SunnedScreen,
  type SunWashed,
  type SunWashedScreen,
  WASH_FOOT_CLEAR,
  washRings,
} from './ui/sun-layout';
