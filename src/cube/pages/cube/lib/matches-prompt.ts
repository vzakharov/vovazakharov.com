import type { Denial } from '@/cube/shared/backend-protocol';

import type { Priced } from './figures';

/** Why the world did not do what the hand asked: its own denial, or no answer from it at all. */
export type Refusal = Denial | 'unreachable';

/** A price tag: what a press would charge for, and how much. */
export type Tag = Priced & { on: 'matchbox' | 'match' | 'arson' };

/**
 * The line under the view. By a find, how to `take` it; with a match in the
 * hands, how to `strike` it or, by a mannequin, to `light` them; where the
 * player may not, `signIn` or that they are `short`; or why the world refused.
 */
export type Line =
  | { says: 'take' | 'strike' | 'light' | 'signIn' | 'short' }
  | { says: 'refused'; why: Refusal };

/** What the page shows about matches: a line, and a tag on what a press would be charged for. */
export type MatchesPrompt = { line: Line | null; tag: Tag | null };
