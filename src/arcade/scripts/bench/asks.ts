import type { Verdict } from '@/arcade/entities/game';

/** What the page asks the critic, who works beside it so that the glass never waits. */
export type Ask =
  /** What a sentence's game is like to play. */
  | { ask: 'judge'; text: string }
  /** The first number from `from` on whose game is one. */
  | { ask: 'roll'; from: number };

export type Answer =
  | { to: 'judge'; text: string; verdict: Verdict | null }
  | { to: 'roll'; text: string; verdict: Verdict }
  /** How many games have been turned down so far. */
  | { to: 'binned'; count: number };

/** The seed the critic plays with, which its best play is shown from. */
export const CRITIC_SEED = 11;
