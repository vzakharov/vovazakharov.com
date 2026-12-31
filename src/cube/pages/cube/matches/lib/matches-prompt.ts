import type {
  Denial,
  PenKind,
  Priced,
  Taxed,
} from '@/cube/shared/backend-protocol';

/** Why the world did not do what the hand asked: its own denial, or no answer from it at all. */
export type Refusal = Denial | 'away';

/**
 * What a press would charge for, and how much. The `welcome` and the
 * `first-pen` are gifts, a `cubon` pays for the drawing on its sheet, and to
 * `strike` a match costs nothing either, but for the tax it may take.
 */
export type Charge = Priced & {
  on:
    | 'matchbox'
    | 'match'
    | 'welcome'
    | 'arson'
    | 'strike'
    | 'haunted-sheet'
    | PenKind
    | 'first-pen'
    | 'pin'
    | 'cubon';
};

/** A price tag: a charge, with the `tax` the press would take as well, if any; or a tax just paid. */
export type Tag = (Charge & { tax: number | null }) | Taxed;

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

/** What there is to say of matches, null where there is nothing. */
export type WithLine = { line: Line | null };

/** What the page shows about matches: a line, and a tag on what a press would be charged for. */
export type MatchesPrompt = WithLine & { tag: Tag | null };
