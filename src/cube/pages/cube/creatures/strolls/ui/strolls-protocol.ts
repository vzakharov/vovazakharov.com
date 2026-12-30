import type { StrollAsked, Visit } from '@/cube/features/creatures';

/** A stroll, by what it is asked about under. */
type Keyed = { key: string };

export type Strolls = {
  question: Keyed & { asked: StrollAsked };
  answer: Keyed & { visits: readonly Visit[] };
};
