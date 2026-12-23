import type { Denial } from '@/cube/shared/backend-protocol';

import type { Priced } from './figures';

/** Why the world did not do what the hand asked: its own denial, or no answer from it at all. */
export type Refusal = Denial | 'unreachable';

/** What a press would take for a price, or what keeps the player from it. */
export type Taken = Priced & {
  says: 'take' | 'takeShort' | 'takeOut' | 'takeMatch' | 'takeMatchShort';
};

/**
 * The line about what lies in reach; what a press does with the match in the
 * hands, `strike` bringing it to the box, `flick` lighting it there and
 * `light` putting it to a mannequin, or `lightShort`, what keeps the player
 * from that; or why the world refused.
 */
type Line =
  | Taken
  | { says: 'strike' | 'flick' | 'light' | 'lightShort' }
  | { says: 'refused'; why: Refusal };

/**
 * What the page shows about matches: a line, and the `fine` on a price tag
 * while the player, a match in their hands, has a mannequin by them.
 */
export type MatchesPrompt = { line: Line | null; fine: number | null };
