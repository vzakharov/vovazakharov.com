import { f32, vecf, wgsl } from '@/gpu/shared/shader';

import {
  BAND_HEIGHTS,
  GROUND_STOPS,
  LAND_PALETTE,
  SHORE_TOP,
} from '../../lib/land-colour';
import {
  LAND_OCTAVES,
  LATTICE_WRAP,
  SAND_RIPPLE,
} from '../../lib/land-octaves';
import { TREELINE } from '../../model/forest-cover';
import { FLOOR_COVER } from '../../model/forest-floor';
import { STAND_IN_PUSH } from '../tile-store';

/** `rockDark` as `LAND_ROCK_DARK`. */
const constantOf = (material: string) =>
  `LAND_${material.replaceAll(/[A-Z]/g, (capital) => `_${capital}`).toUpperCase()}`;

/**
 * What the land's shaders read of the values TypeScript holds: the ground's
 * colour stops, each its linear colour and in `w` its height in metres; what
 * the sun lays on level land; every material of `LAND_PALETTE` as
 * `LAND_<MATERIAL>`; the bands' heights; how far behind itself a stand-in tile draws; and the noise's octaves, each its
 * cell's width and the turn into its axes, a matrix whose columns are the
 * turn's rows, so `metres * LAND_TURNS[i]` is the place turned.
 */
export const LAND_CONSTANTS = wgsl(
  'island/pages/island/ui/real/land-constants',
  /* wgsl */ `
const GROUND_STOP_COUNT = ${String(GROUND_STOPS.length)};
const GROUND_STOPS = array<vec4f, GROUND_STOP_COUNT>(
${GROUND_STOPS.map(([level, colour]) => `  ${vecf([...colour, level])},`).join('\n')}
);

${Object.entries(LAND_PALETTE)
  .map(
    ([material, colour]) => `const ${constantOf(material)} = ${vecf(colour)};`,
  )
  .join('\n')}

const SHORE_TOP = ${f32(SHORE_TOP)};
const UPLAND_FROM = ${f32(BAND_HEIGHTS.upland[0])};
const UPLAND_TO = ${f32(BAND_HEIGHTS.upland[1])};
const MOUNTAIN_FROM = ${f32(BAND_HEIGHTS.mountain[0])};
const MOUNTAIN_TO = ${f32(BAND_HEIGHTS.mountain[1])};
const SNOW_LINE = ${f32(BAND_HEIGHTS.snowLine)};
const TREELINE = ${f32(TREELINE)};
const FLOOR_COVER_FROM = ${f32(FLOOR_COVER[0])};
const FLOOR_COVER_TO = ${f32(FLOOR_COVER[1])};

const STAND_IN_PUSH = ${f32(STAND_IN_PUSH)};

const LATTICE_WRAP = ${f32(LATTICE_WRAP)};
const LAND_OCTAVE_COUNT = ${String(LAND_OCTAVES.length)};
const RIPPLE_WIND = ${vecf(SAND_RIPPLE.wind)};
const RIPPLE_LENGTH = ${f32(SAND_RIPPLE.length)};
const LAND_CELLS = array<f32, LAND_OCTAVE_COUNT>(
${LAND_OCTAVES.map(({ cell }) => `  ${f32(cell)},`).join('\n')}
);
const LAND_TURNS = array<mat3x3f, LAND_OCTAVE_COUNT>(
${LAND_OCTAVES.map(({ rows }) => `  mat3x3f(${rows.map((row) => vecf(row)).join(', ')}),`).join('\n')}
);
`,
);
