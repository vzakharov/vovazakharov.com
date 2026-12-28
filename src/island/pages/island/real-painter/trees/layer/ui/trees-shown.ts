import { z } from 'zod';

/**
 * Which of the trees' two draws a page makes: `near` the instanced trees
 * alone, `far` the canopy alone, `all` both. A diagnostic, for timing each.
 */
const TREES_SHOWN = ['all', 'near', 'far', 'none'] as const;

export type TreesShown = (typeof TREES_SHOWN)[number];

const shownSchema = z.enum(TREES_SHOWN);

/** The query parameter that sets it: `/island?trees=near`. */
const SHOWN_QUERY = 'trees';

/** What a page at `search` draws of the trees: the URL's `?trees=`, else all. */
export function treesShown(search: string): TreesShown {
  const asked = new URLSearchParams(search).get(SHOWN_QUERY);
  if (asked === null) return 'all';
  const result = shownSchema.safeParse(asked);
  if (!result.success) {
    throw new Error(`trees ${asked}: ${z.prettifyError(result.error)}`);
  }
  return result.data;
}

/** Whether a page showing `shown` draws the instanced trees near the eye. */
export const drawsNear = (shown: TreesShown): boolean =>
  shown === 'all' || shown === 'near';

/** Whether a page showing `shown` draws the canopy beyond them. */
export const drawsFar = (shown: TreesShown): boolean =>
  shown === 'all' || shown === 'far';
