import { asError } from '@/kernel/shared/lib/error-class';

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
} from '@/arcade/entities/game';

import type { Answer, Ask } from './asks';
import type { Known } from './held';
import { sayingsOf } from './sayings';

function designsIn(text: string): readonly Designed[] {
  const script = completeScript(readScript(text));
  const designs = 'gene' in script ? null : designsOf(script);
  if (designs === null) throw new Error(`Says no game: ${text}`);
  return designs;
}

const judged = (text: string): Found => ({
  text,
  verdicts: everyAct(designsIn(text)).map(({ design }) =>
    judge(design, CRITIC_SEED),
  ),
});

function foundFor(ask: Ask): Known {
  const found = ask.ask === 'find' ? findFor(ask.slot) : judged(ask.text);
  const { text } = found;
  // Words take a while to find, and are found here so that no page waits for them.
  const sayings = sayingsOf(designsIn(text), readScript(text).number);
  return { ...found, sayings };
}

/** What the critic makes of `ask`. */
export function answered(ask: Ask): Answer {
  const { key } = ask;
  try {
    const found = foundFor(ask);
    return { key, found };
  } catch (error) {
    // A throw in a worker reaches no listener of the page's, so it is posted.
    return { key, failed: asError(error).message };
  }
}
