import { wgsl } from '@/gpu/shared/shader';

/**
 * The bind group the air's tables take in every pipeline that reads them — a
 * whole group, so a scene's own groups keep whatever bindings they have.
 */
export const AIR_GROUP = 2;

export const AIR_SLOT = wgsl(
  'nature/shared/air/air-slot',
  `const AIR_GROUP = ${String(AIR_GROUP)};`,
);
