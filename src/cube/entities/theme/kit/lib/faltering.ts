import { lerp } from '@/scene/shared/lib/ease';

import { hashOf, unitOf } from '@/gpu/shared/shader';

import { FLASH_EVERY } from '@/cube/shared/lib/flashes';

const HOUR_FLASHES = 3600 / FLASH_EVERY;

/** Whether a light fails at an instant of the shared clock, as `faltering.wgsl` has it. */
export function faltering(
  seconds: number,
  hour: number,
  word: number,
  often: number,
): boolean {
  const nth = Math.floor(seconds / FLASH_EVERY);
  const fit = hashOf(word, (nth + hour * HOUR_FLASHES) >>> 0);
  const lasts = lerp(0.08, 0.3, unitOf(fit));
  const starts = (FLASH_EVERY - lasts) * unitOf(hashOf(fit, 2));
  const since = seconds - nth * FLASH_EVERY - starts;
  return unitOf(hashOf(fit, 1)) < often && since >= 0 && since < lasts;
}
