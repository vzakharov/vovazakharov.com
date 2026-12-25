/** The critic at work, in a worker of its own: answers one ask at a time. */
import { asError } from '@/kernel/shared/lib/error-class';

import {
  completeScript,
  CRITIC_SEED,
  designsOf,
  everyAct,
  findFor,
  type Found,
  judge,
  readScript,
} from '@/arcade/entities/game';

import type { Answer, Ask } from './asks';

function judged(text: string): Found {
  const script = completeScript(readScript(text));
  const designs = 'gene' in script ? null : designsOf(script);
  if (designs === null) throw new Error(`Says no game: ${text}`);
  const verdicts = everyAct(designs).map(({ design }) =>
    judge(design, CRITIC_SEED),
  );
  return { text, verdicts };
}

const foundFor = (ask: Ask): Found =>
  ask.ask === 'find' ? findFor(ask.slot) : judged(ask.text);

function answered(ask: Ask): Answer {
  const { key } = ask;
  try {
    const found = foundFor(ask);
    return { key, found };
  } catch (error) {
    // A throw in a worker reaches no listener of the page's, so it is posted.
    return { key, failed: asError(error).message };
  }
}

globalThis.addEventListener('message', ({ data }: MessageEvent<Ask>) => {
  globalThis.postMessage(answered(data), { transfer: [] });
});
