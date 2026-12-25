import { lerp, smoothstep } from '@/scene/shared/lib/ease';

/** A balance on its way from one number to another. */
export type Run = { had: number; has: number };

/**
 * Cubles gone from a purse that the page has yet to be done showing: all that
 * was `paid` while it is at it, out of what the player `had` before the first.
 */
export type Spent = Run & { paid: number };

/**
 * What there is to show, `spent` being shown already, once a balance of
 * `before` is `after`: payments add up, and cubles that only come in show
 * nothing. A null balance is nobody's.
 */
export function spentAfter(
  spent: Spent | null,
  before: number | null,
  after: number | null,
): Spent | null {
  if (before === null || after === null) return null;
  const paid = (spent?.paid ?? 0) + Math.max(0, before - after);
  return paid === 0 ? null : { paid, had: spent?.had ?? before, has: after };
}

/** How long the old balance stands before it runs, and when it has run, in ms. */
const RUN = { from: 350, to: 1000 };

/** The whole number a balance shows `ms` into its run. */
export const runAt = ({ had, has }: Run, ms: number): number =>
  Math.round(lerp(had, has, smoothstep(RUN.from, RUN.to, ms)));
