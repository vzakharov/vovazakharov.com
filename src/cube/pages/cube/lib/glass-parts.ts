import { wgsl } from '@/gpu/shared/shader';

/** What a face of an arcade machine's light is, as its `paint` tells the shader. */
export const GLASS_PARTS = { tube: 0, marquee: 1, sheen: 2, pool: 3 } as const;

export const GLASS_PART_NUMBERS = wgsl(
  'lib/glass-parts',
  /* wgsl */ `
const MARQUEE_PART = ${String(GLASS_PARTS.marquee)}u;
const POOL_PART = ${String(GLASS_PARTS.pool)}u;
`,
);
