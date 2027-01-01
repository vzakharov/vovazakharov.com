import { asError } from '@/kernel/shared/lib/error-class';

import type { Stepped } from '@/arcade/shared/steps';
import {
  everyAct,
  findFor,
  type Found,
  gameSurelySaid,
  judge,
  type Verdict,
} from '@/arcade/entities/game';

import type { Answer, Sought } from '../../asks';
import { type Known, sayingsOf } from '../../holding';

function* judged(text: string): Stepped<Found> {
  const verdicts: Verdict[] = [];
  for (const { design } of everyAct(gameSurelySaid(text).designs)) {
    verdicts.push(yield* judge(design));
  }
  return { text, verdicts };
}

/** `found` with what it says: words take a while to find, and are found here so that no page waits for them. */
export function worded(found: Found): Known {
  const { number, designs } = gameSurelySaid(found.text);
  const sayings = sayingsOf(designs, number);
  return { ...found, sayings };
}

const looked = (ask: Sought): Stepped<Found> =>
  ask.ask === 'find' ? findFor(ask.slot) : judged(ask.text);

/** What the critic makes of `ask`, a move of a round to a step. */
export function* answered(ask: Sought): Stepped<Answer> {
  const { key } = ask;
  try {
    const found = yield* looked(ask);
    return { key, found: worded(found) };
  } catch (error) {
    // A throw in a worker reaches no listener of the page's, so it is posted.
    return { key, failed: asError(error).message };
  }
}
