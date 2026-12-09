import { f32, vecf, wgsl } from '@/gpu/shared/shader';

/**
 * What the air is made of, red to blue, in metres and per metre: the gas that
 * scatters blue (Rayleigh), the haze that scatters forward (Mie) and the ozone
 * that only absorbs. Earth's values, as Hillaire 2020 tabulates them.
 */
export const AIR = {
  /** Where the air is taken to end, above the ground. */
  top: 100_000,
  rayleigh: { scatter: [5.802e-6, 13.558e-6, 33.1e-6], height: 8000 },
  mie: {
    scatter: [40e-6, 43e-6, 47e-6],
    absorb: [4e-6, 4e-6, 4.5e-6],
    height: 1200,
    /** How far forward the haze throws light: Henyey and Greenstein's g. */
    lean: 0.8,
  },
  /** A layer whose density falls linearly to nothing `half` either side of `centre`. */
  ozone: {
    absorb: [0.65e-6, 1.881e-6, 0.085e-6],
    centre: 25_000,
    half: 15_000,
  },
  /** What the ground under the air returns of the light falling on it. */
  albedo: [0.04, 0.05, 0.065],
} as const;

/** The numbers above as WGSL constants. */
export const AIR_MEDIUM = wgsl(
  'nature/shared/air/air-medium',
  /* wgsl */ `
const AIR_TOP = ${f32(AIR.top)};
const GAS_SCATTER = ${vecf(AIR.rayleigh.scatter)};
const GAS_HEIGHT = ${f32(AIR.rayleigh.height)};
const HAZE_SCATTER = ${vecf(AIR.mie.scatter)};
const HAZE_ABSORB = ${vecf(AIR.mie.absorb)};
const HAZE_HEIGHT = ${f32(AIR.mie.height)};
const HAZE_LEAN = ${f32(AIR.mie.lean)};
const OZONE_ABSORB = ${vecf(AIR.ozone.absorb)};
const OZONE_CENTRE = ${f32(AIR.ozone.centre)};
const OZONE_HALF = ${f32(AIR.ozone.half)};
const AIR_GROUND_ALBEDO = ${vecf(AIR.albedo)};
`,
);
