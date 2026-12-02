import { f32, vecf, wgsl } from '@/gpu/shared/shader';

import { LAND_IRRADIANCE } from '../../lib/lamps';
import { GROUND_STOPS } from '../../lib/land-colour';

/**
 * What the land's shader reads of the values TypeScript holds: the ground's
 * colour stops, each its linear colour and in `w` its height in metres, and
 * what the sun lays on level land.
 */
export const LAND_CONSTANTS = wgsl(
  'island/pages/island/ui/real/land-constants',
  /* wgsl */ `
const LAND_IRRADIANCE = ${f32(LAND_IRRADIANCE)};
const GROUND_STOP_COUNT = ${String(GROUND_STOPS.length)};
const GROUND_STOPS = array<vec4f, GROUND_STOP_COUNT>(
${GROUND_STOPS.map(([level, colour]) => `  ${vecf([...colour, level])},`).join('\n')}
);
`,
);
