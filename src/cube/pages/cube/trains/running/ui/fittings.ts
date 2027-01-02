/** How the trains near an eye are fitted out, each line's built once. */
import { keptIn } from '@/kernel/shared/cache';

import type { TrainLook } from '@/cube/entities/world';

import { coachOf, type Fitted } from '../../carriages';

const fittings = new Map<string, Fitted>();

/** A word for what a line's carriages look like: no two of one word differ. */
export const wordOfLook = ({ kind, looksBy }: TrainLook): string =>
  `${kind} ${String(looksBy)}`;

export const fittedOut = (look: TrainLook): Fitted =>
  keptIn(fittings, wordOfLook(look), () => coachOf(look));
