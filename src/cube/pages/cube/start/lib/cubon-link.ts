import { memo } from '@/dice/shared/lib/memo';

import {
  claimableSchema,
  claimIn,
  claimPathOf,
  CUBE_BACKEND,
} from '@/cube/shared/backend-protocol';

/** What the fragment of a link to a cubon starts with, before the claim on it. */
const CLAIM_PREFIX = 'cubon=';

/** The claim on a cubon that `fragment`, a URL's, carries, good or not; null for any other fragment. */
export const claimInFragment = (fragment: string): string | null =>
  fragment.startsWith(CLAIM_PREFIX)
    ? fragment.slice(CLAIM_PREFIX.length)
    : null;

/** The link that has whoever opens it claim a cubon by `claim`, on the site of `page`. */
export const cubonLink = (
  claim: string,
  { origin, pathname }: Pick<Location, 'origin' | 'pathname'>,
): string => `${origin}${pathname}#${CLAIM_PREFIX}${claim}`;

/** How long to wait for the world's word before going on without it, in milliseconds. */
const PATIENCE = 5000;

const asked = memo<Promise<boolean>>(8);

/** What `url` answers with, null for an error; fails where the answer is not all here in time. */
async function heardFrom(url: string): Promise<unknown> {
  const answer = await fetch(url, { signal: AbortSignal.timeout(PATIENCE) });
  return answer.ok ? answer.json() : null;
}

/** What the world says of whether `claim` would get anybody its cubon, as of the page's first asking. */
async function askedOf(claim: string): Promise<boolean> {
  if (claimIn(claim) === null) return false;
  const answer = await heardFrom(`${CUBE_BACKEND}${claimPathOf(claim)}`).catch(
    // Out of reach: whoever signs in to claim it hears that then.
    () => null,
  );
  return answer === null || claimableSchema.parse(answer).isGood;
}

/** Whether `claim` still gets anybody its cubon. */
export const isClaimable = async (claim: string): Promise<boolean> =>
  asked(claim, async () => askedOf(claim));
