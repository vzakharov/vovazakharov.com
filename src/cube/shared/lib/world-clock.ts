/** How far the world's clock is ahead of this computer's, in ms. */
let ahead = 0;

/**
 * What the clock all players share reads, in ms since the epoch: the computer's
 * own, put right by the world's once that is heard. Whatever everybody is to
 * see at one moment goes by it, and never by `Date.now()`.
 */
export const worldNow = (): number => Date.now() + ahead;

/**
 * Hears that the world's clock read `theirs` at some moment between `askedMs`
 * by the computer's own clock and now. A clock that may be right already stays
 * as it is, since putting it right is a jolt to all that moves.
 */
export function hearWorldClock(theirs: number, askedMs: number): void {
  const [least, most] = [theirs - Date.now(), theirs - askedMs];
  if (ahead < least || ahead > most) ahead = (least + most) / 2;
}
