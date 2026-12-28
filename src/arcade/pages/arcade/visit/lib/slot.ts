import type { Slot } from '@/arcade/entities/game';

import { strangenessAt } from './walk';

/** What the machine at `nth` is known by, the same for every visitor. */
export const slotAt = (nth: number): Slot => ({
  number: String(nth),
  strangeness: strangenessAt(nth),
});
