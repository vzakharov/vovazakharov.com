import { f32, wgsl } from '@/gpu/shared/shader/wgsl';

/**
 * How often one light may flash, in seconds: once in each half of one, so that
 * no second has more than three of its flashes in it, as many as are safe for
 * whoever flashing light gives fits.
 */
export const FLASH_EVERY = 0.5;

/** `FLASH_EVERY` as a WGSL constant. */
export const FLASHES = wgsl(
  'flashes',
  `const FLASH_EVERY = ${f32(FLASH_EVERY)};`,
);
