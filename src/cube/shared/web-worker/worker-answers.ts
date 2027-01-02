import { asError } from '@/kernel/shared/lib/error-class';

import type { Exchange, Put, Unanswered } from './asked-worker';

/** An answer, and what of it leaves this thread with it. */
type Answered<Answer> = { answer: Answer; transfer: Transferable[] };

/**
 * Has this worker answer every question `openAsking` puts to it, as `work` works
 * it out: one at a time, the urgent ones first, else in the order asked.
 */
export function answerWith<Asked extends Exchange>(
  work: (
    question: Asked['question'],
  ) => Promise<Answered<Asked['answer']>> | Answered<Asked['answer']>,
): void {
  /** Resolves once everything asked before is answered. */
  let answered = Promise.resolve();
  const waiting: Array<Put<Asked['question']>> = [];
  const turns = new MessageChannel();
  turns.port1.start();
  /**
   * Resolves once the worker has heard what was asked while it worked, which it
   * does between tasks alone.
   */
  const heard = async (): Promise<void> => {
    const { promise, resolve } = Promise.withResolvers<void>();
    turns.port1.addEventListener(
      'message',
      () => {
        resolve();
      },
      { once: true },
    );
    turns.port2.postMessage(null, []);
    return promise;
  };
  const reply = async (question: Asked['question']): Promise<void> => {
    try {
      const { answer, transfer } = await work(question);
      postMessage(answer, { transfer });
    } catch (error) {
      // A throw in a worker says nothing of what was asked, so it is posted.
      const failed: Unanswered = { failed: asError(error).message };
      postMessage(failed);
    }
  };
  const answerNext = async (): Promise<void> => {
    const urgent = waiting.findIndex(({ isUrgent }) => isUrgent);
    const [next] = waiting.splice(Math.max(urgent, 0), 1);
    if (next === undefined) return;
    await reply(next.question);
    await heard();
  };
  addEventListener(
    'message',
    ({ data }: MessageEvent<Put<Asked['question']>>) => {
      waiting.push(data);
      answered = answered.then(answerNext);
    },
  );
}
