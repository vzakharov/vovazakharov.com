import { asError } from '@/kernel/shared/lib/error-class';

import type { Stepped } from '@/arcade/shared/steps';
import {
  completeScript,
  CRITIC_SEED,
  type Designed,
  designsOf,
  everyAct,
  findFor,
  type Found,
  judge,
  readScript,
  type Verdict,
} from '@/arcade/entities/game';

import type { Answer, Sought } from '../../asks';
import { type Known, sayingsOf } from '../../holding';

function designsIn(text: string): readonly Designed[] {
  const script = completeScript(readScript(text));
  const designs = 'gene' in script ? null : designsOf(script);
  if (designs === null) throw new Error(`Says no game: ${text}`);
  return designs;
}

function* judged(text: string): Stepped<Found> {
  const verdicts: Verdict[] = [];
  for (const { design } of everyAct(designsIn(text))) {
    verdicts.push(yield* judge(design, CRITIC_SEED));
  }
  return { text, verdicts };
}

/** `found` with what it says: words take a while to find, and are found here so that no page waits for them. */
export function worded(found: Found): Known {
  const { text } = found;
  const sayings = sayingsOf(designsIn(text), readScript(text).number);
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
