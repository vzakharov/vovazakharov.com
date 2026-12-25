import { rollsOf } from '@/arcade/shared/rolls';
import {
  INITIALS,
  LISTED,
  ranked,
  type Row,
  SIGNED_WITH,
} from '@/arcade/shared/table';
import { doorsOf, readScript } from '@/arcade/entities/game';

import type { Held } from './held';
import type { Cast } from './holding';

/** What the best of a machine's own names has at least, where the expert scored next to nothing. */
const LEAST = 100;

/** A score as a machine counts: in tens, and never none. */
const inTens = (score: number): number =>
  Math.max(1, Math.floor(score / 10)) * 10;

/** What the expert scores in one time round the game. */
export function expertsScore({ acts, verdicts }: Held): number {
  const inAct = (act: Cast): number => {
    const own = verdicts.get(act)?.best.score ?? 0;
    const { inside, design } = act;
    return own + (inside === null ? 0 : doorsOf(design) * inAct(inside));
  };
  return acts.reduce((sum, act) => sum + inAct(act), 0);
}

/**
 * The names a machine comes with, of people nobody has met: the best of them
 * a little ahead of the expert, for whoever plays well to have a place among them.
 */
function rolledIn(held: Held): Row[] {
  const rolls = rollsOf(readScript(held.text).number).under('scores');
  const top = Math.max(LEAST, expertsScore(held));
  let score = inTens(top * (1.2 + 1.6 * rolls.share('top')));
  return Array.from({ length: LISTED }, (_, nth) => {
    const own = rolls.under(String(nth));
    const who = Array.from(
      { length: SIGNED_WITH },
      (_letter, at) => INITIALS[own.whole(String(at), 0, INITIALS.length - 1)],
    ).join('');
    const row = { who, score };
    score = inTens(score * (0.62 + 0.3 * own.share('less')));
    return row;
  });
}

/**
 * The best a machine has seen: its own names, those `recorded` on it among
 * them, and `best`, the score of whoever looks, null for none.
 */
export const scoresOf = (
  held: Held,
  recorded: readonly Row[],
  best: number | null,
): Row[] =>
  ranked([
    ...recorded,
    ...rolledIn(held),
    ...(best === null ? [] : [{ who: 'YOU', score: best }]),
  ]);

/** Whether `score` would have a place on the table of `held` with those `recorded` on it. */
export function isListed(
  held: Held,
  recorded: readonly Row[],
  score: number,
): boolean {
  const last = scoresOf(held, recorded, null).at(-1);
  return last === undefined || score > last.score;
}
