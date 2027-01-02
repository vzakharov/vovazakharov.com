import { workerFailure } from './worker-failure';

/** What passes between a page and one of its workers: any question it is asked, and any answer. */
export type Exchange = { question: unknown; answer: object };

/** What a worker posts in place of the answer it could not work out. */
export type Unanswered = { failed: string };

/** Whether an answer is waited for, and so is to come before those that are not. */
type Urgent = { isUrgent: boolean };

/** A question as it is put to a worker. */
export type Put<Question> = Urgent & { question: Question };

/** What a page's thread asks of a worker, which may fail it. */
type Asking<Question> = {
  /**
   * Asks the question of `key`, once until it is answered, or once more if it
   * turns `isUrgent` meanwhile; resolves when it is, or as soon as there is no
   * worker.
   */
  ask: (
    key: string,
    question: () => Question,
    isUrgent?: boolean,
  ) => Promise<void>;
  /** Whether the worker is given up, the page then doing its work itself. */
  isGone: () => boolean;
};

/**
 * The page's one worker for `what`, started by `begin` at the first question: a
 * page left open past the next deploy has all its scripts by then. `hear` takes
 * each answer in, and says which key's it is. A worker that fails is given up,
 * which costs the page smoothness and no answer.
 */
export function openAsking<Asked extends Exchange>(
  what: string,
  begin: () => Worker,
  hear: (answer: Asked['answer']) => string,
): Asking<Asked['question']> {
  /** Null once it has failed. */
  let worker: Worker | null | undefined;
  /** What is asked for and not answered yet, by its key, each with what waits for it. */
  const awaited = new Map<string, Urgent & PromiseWithResolvers<void>>();

  const giveUp = (why: string): void => {
    reportError(new Error(`${what}: ${why}`));
    worker?.terminate();
    worker = null;
    for (const { resolve } of awaited.values()) resolve();
    awaited.clear();
  };

  const begun = (): Worker => {
    const started = begin();
    started.addEventListener('error', (event) => {
      giveUp(workerFailure(event));
    });
    started.addEventListener(
      'message',
      ({ data }: MessageEvent<Asked['answer'] | Unanswered>) => {
        if ('failed' in data) {
          giveUp(data.failed);
          return;
        }
        const key = hear(data);
        awaited.get(key)?.resolve();
        awaited.delete(key);
      },
    );
    return started;
  };

  return {
    ask: async (key, question, isUrgent = false) => {
      if (worker === null) return;
      const asked = awaited.get(key);
      if (asked !== undefined && (asked.isUrgent || !isUrgent)) {
        return asked.promise;
      }
      const wanted = asked ?? Promise.withResolvers<void>();
      awaited.set(key, { ...wanted, isUrgent });
      worker ??= begun();
      const put: Put<Asked['question']> = { question: question(), isUrgent };
      worker.postMessage(put, []);
      return wanted.promise;
    },
    isGone: () => worker === null,
  };
}
