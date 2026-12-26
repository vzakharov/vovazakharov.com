/** The critic at work, in a worker of its own: looks for one game at a time, and recalls any found before. */
import { asError } from '@/kernel/shared/lib/error-class';

import type { Answer, Ask, Order } from '../../asks';
import { openArchive } from '../api/archive';
import { answered, worded } from './critic';
import { deskOf } from './desk';

const archive = openArchive();

const reply = (answer: Answer): void => {
  globalThis.postMessage(answer, { transfer: [] });
};
/** Has `work` tell the page where it fails: a throw in a worker reaches no listener of the page's. */
const told = (key: string, work: Promise<void>): void => {
  work.catch((error: unknown) => {
    reply({ key, failed: asError(error).message });
  });
};

const desk = deskOf({
  begun: answered,
  done: (answer) => {
    reply(answer);
    if ('failed' in answer || answer.found === null) return;
    const { key, found } = answer;
    if (found.verdicts === null) return;
    const { text, verdicts } = found;
    told(key, archive.keep(key, { text, verdicts }));
  },
});

async function recall(key: string): Promise<void> {
  const kept = await archive.recall(key);
  reply({ key, found: kept && worded(kept) });
}

globalThis.addEventListener(
  'message',
  ({ data }: MessageEvent<Ask | Order>) => {
    if ('order' in data) desk.order(data.order);
    else if (data.ask === 'recall') told(data.key, recall(data.key));
    else desk.take(data);
  },
);
