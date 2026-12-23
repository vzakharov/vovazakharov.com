import type { Denial } from '@/cube/shared/backend-protocol';

/** Why the world did not do what the hand asked: its own denial, or no answer from it at all. */
export type Refusal = Denial | 'unreachable';

/** What a press of the hand would do for a price, or what keeps the player from it. */
export type Offered = {
  says:
    | 'take'
    | 'takeShort'
    | 'takeOut'
    | 'takeMatch'
    | 'takeMatchShort'
    | 'light'
    | 'lightShort';
  price: number;
};

/**
 * The line the page shows about a matchbox, a mannequin or a match: what is
 * `Offered`; that the match waits to be struck, and the fine that follows; or why the world refused.
 */
export type MatchesPrompt =
  | Offered
  | { says: 'strike'; price: number }
  | { says: 'refused'; why: Refusal };
