import type { Denial, Priced, Taxed } from '@/cube/shared/backend-protocol';

/** Why the world did not do what the hand asked: its own denial, or no answer from it at all. */
export type Refusal = Denial | 'away';

/**
 * A price tag: what a press would charge for, and how much, or a tax just paid.
 * The `welcome`'s says it is a gift.
 */
export type Tag =
  | (Priced & {
      on: 'matchbox' | 'match' | 'welcome' | 'arson' | 'sheet' | 'pin';
    })
  | Taxed;

export type Tagged = { tag: Tag };

/** The lines that also say how to be done with the matchbox in the hands. */
export type PuttingAway = 'strike' | 'burn';

/**
 * The line under the view. By a find or a sheet of paper, how to `take` it, and
 * by the place for a drawing, how to `pin` one; with a matchbox in the hands,
 * how to `strike` a match or be done with the box, how to be done with one left
 * to `burn`, or, by a mannequin, to `light` them; that the player is `short` of
 * the price; or why the world refused, or would. `key` is the matchbox's, null
 * where it has none.
 */
export type Line =
  | { says: 'take' | 'pin' | 'light' | 'short' }
  | { says: PuttingAway; key: string | null }
  | { says: 'refused'; why: Refusal };

/** What the page shows about matches: a line, and a tag on what a press would be charged for. */
export type MatchesPrompt = { line: Line | null; tag: Tag | null };
