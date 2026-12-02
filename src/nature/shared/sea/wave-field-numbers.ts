import { f32, wgsl } from '@/gpu/shared/shader';

<<<<<<< HEAD:src/nature/shared/sea/wave-field-numbers.ts
import { HOUR_SECONDS, RADIANS_A_TURN } from '../swell';
import { CASCADES, CHOP, TILE } from './cascade';
=======
import { HOUR_SECONDS, RADIANS_A_TURN } from '@/nature/shared/swell';

import { CASCADES, CHOP, TILE } from '../../../../surface';
>>>>>>> ac0b87e85c0efc76de07ce43248f0490204d708e:src/cube/widgets/outdoors/scene/wave/field/lib/wave-field-numbers.ts

/** Complex pairs a cascade's transform carries: two textures' worth. */
export const FIELD_LAYERS = CASCADES.length * 2;

/** The wave field's numbers TypeScript holds too, as its compute passes read them. */
export const WAVE_FIELD_NUMBERS = wgsl(
  'sea/wave-field-numbers',
  /* wgsl */ `
const TAU = ${f32(RADIANS_A_TURN)};
const FIELD_TILE = ${String(TILE)}u;
const FIELD_HOUR = ${String(HOUR_SECONDS)}u;
const FIELD_CHOP = ${f32(CHOP)};
`,
);
