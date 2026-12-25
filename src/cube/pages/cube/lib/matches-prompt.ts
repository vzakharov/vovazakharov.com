import type {
  Denial,
  PenKind,
  Priced,
  Taxed,
} from '@/cube/shared/backend-protocol';

/** Why the world did not do what the hand asked: its own denial, or no answer from it at all. */
export type Refusal = Denial | 'away';

/**
 * A price tag: what a press would charge for, and how much, or a tax just paid.
 * The `welcome`'s and the `first-pen`'s say they are gifts.
 */
export type Tag =
  | (Priced & {
      on:
        | 'matchbox'
        | 'match'
        | 'welcome'
        | 'arson'
        | 'sheet'
        | 'pen'
        | PenKind
        | 'first-pen'
        | 'pin';
    })
  | Taxed;

export type Tagged = { tag: Tag };

/** The lines that also say how to be done with the matchbox in the hands. */
export type PuttingAway = 'strike' | 'burn';

/** What there is to do with paper or a pen just picked up: `draw`, or find the other of them first. */
export type Drawable = 'draw' | 'needs-pen' | 'needs-sheet';

/**
 * The line under the view. By a find, a pen or a sheet of paper, how to `take`
 * it, and with paper or a pen just picked up, what is next; by the place for a
 * drawing, how to `pin` one. With a matchbox in the hands, how to `strike` a
 * match or be done with the box, how to be done with one left to `burn`, or, by
 * a mannequin, to `light` them. Or else that the player is `short` of the price,
 * or why the world refused, or would. `key` is the matchbox's, null where it has
 * none.
 */
export type Line =
  | { says: 'take' | 'pin' | 'light' | 'short' | Drawable }
  | { says: PuttingAway; key: string | null }
  | { says: 'refused'; why: Refusal };

/** What the page shows about matches: a line, and a tag on what a press would be charged for. */
export type MatchesPrompt = { line: Line | null; tag: Tag | null };
