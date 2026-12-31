import type { Bubble } from '../../../others';

/** Seconds the words over a bubble take to be read. */
const READ_IN = 3;

/**
 * The bubble that a frame, `seconds` long, has over it what the hand would do
 * there, `seen` being the one the hand would answer: the first of a visit for as
 * long as it is one of those `up`, and the next one too where the words were not
 * up long enough to be read.
 */
export function bubbleTold(): (
  seen: Bubble | null,
  up: readonly Bubble[],
  seconds: number,
) => Bubble | null {
  let whose: string | null = null;
  let told = 0;
  return (seen, up, seconds) => {
    if (!up.some(({ badge }) => badge === whose)) whose = null;
    if (seen === null) return null;
    if (whose === null && told < READ_IN) whose = seen.badge;
    if (seen.badge !== whose) return null;
    told += seconds;
    return seen;
  };
}
