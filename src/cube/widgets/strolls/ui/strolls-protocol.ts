import type { WithKey } from '@/kernel/shared/typings';

import type { StrollAsked, Visit } from '@/cube/features/creatures';

/** Each stroll by what it is asked about under. */
export type Strolls = {
  question: WithKey & { asked: StrollAsked };
  answer: WithKey & { visits: readonly Visit[] };
};
