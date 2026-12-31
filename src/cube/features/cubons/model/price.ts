import type { CarriedSheet } from '@/cube/shared/backend-protocol';
import { isCheapest, priceOf } from '@/cube/entities/world';

/**
 * What it costs to pin `sheet` up on floor `n`: nothing for a cubon's, which
 * is good wherever a drawing costs the least; null where it is not.
 */
export function pinPriceOf({ cubon }: CarriedSheet, n: number): number | null {
  if (cubon === undefined) return priceOf('drawing', n);
  return isCheapest(n) ? 0 : null;
}
