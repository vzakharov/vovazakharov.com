import { HOUR_MS } from '@/cube/shared/lib/clock';
import type { Night } from '@/cube/entities/world';

/** Which creatures one may ask to see. */
export const ASKED_FOR = ['all', 'awake', 'soon'] as const;

export type AskedFor = (typeof ASKED_FOR)[number];

/** Whether a creature that is out in `ms`, or has been where that is past, is one of those asked for. */
const AMONG: Record<AskedFor, (ms: number) => boolean> = {
  all: () => true,
  awake: (ms) => ms <= 0,
  soon: (ms) => ms > 0 && ms <= HOUR_MS,
};

/** Whether a creature is among those `askedFor` at `now`, on a `night` going on or ahead. */
export const isAmong = (
  askedFor: AskedFor,
  { outAt }: Night,
  now: number,
): boolean => AMONG[askedFor](outAt - now);
