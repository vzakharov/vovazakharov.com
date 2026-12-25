import { moveOf } from '@/arcade/entities/game';

import type { Held } from './held';
import type { Cast } from './holding';
import type { Hands } from './session';

/** The expert's own moves in each act, tick by tick. */
export const expertsHands =
  ({ verdicts }: Held): Hands<Cast> =>
  (tick, act) =>
    verdicts.get(act)?.moves[Math.floor(tick / moveOf(act.design))] ?? 0;
