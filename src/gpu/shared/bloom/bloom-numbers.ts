import { wgsl } from '@/gpu/shared/shader';

/** How many times the frame is halved: the last is as wide as a glow spreads. */
export const BLOOM_LEVELS = 5;

/** `BLOOM_LEVELS` as a WGSL constant of that name. */
export const BLOOM_NUMBERS = wgsl(
  'gpu/shared/bloom/bloom-numbers',
  /* wgsl */ `
const BLOOM_LEVELS = ${BLOOM_LEVELS.toFixed(1)};
`,
);
