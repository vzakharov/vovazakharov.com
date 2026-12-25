/** The critic at work, in a worker of its own: answers one ask at a time. */
import { asError } from '@/kernel/shared/lib/error-class';

import { rollsOf } from '@/arcade/shared/rolls';
import {
  compile,
  complete,
  CRITIC_SEED,
  findFor,
  type Found,
  judge,
  readSentence,
} from '@/arcade/entities/game';

import type { Answer, Ask } from './asks';

function judged(text: string): Found {
  const { said, number, heat } = readSentence(text);
  const rolls = rollsOf(number);
  const genome = complete(said, rolls);
  const design = 'gene' in genome ? null : compile(genome, rolls, heat);
  if (design === null) throw new Error(`Says no game: ${text}`);
  return { text, verdict: judge(design, CRITIC_SEED) };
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
