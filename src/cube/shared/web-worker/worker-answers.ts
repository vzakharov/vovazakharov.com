import { asError } from '@/kernel/shared/lib/error-class';

import type { Exchange, Unanswered } from './asked-worker';

/** An answer, and what of it leaves this thread with it. */
type Answered<Answer> = { answer: Answer; transfer: Transferable[] };

/**
 * Has this worker answer every question `openAsking` puts to it, in the order
 * asked, as `work` works it out.
 */
export function answerWith<Asked extends Exchange>(
  work: (
    question: Asked['question'],
  ) => Promise<Answered<Asked['answer']>> | Answered<Asked['answer']>,
): void {
  /** Resolves once everything asked before is answered. */
  let answered = Promise.resolve();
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
  addEventListener('message', ({ data }: MessageEvent<Asked['question']>) => {
    answered = answered.then(async () => reply(data));
  });
}
