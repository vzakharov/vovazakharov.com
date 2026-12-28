import { workerFailure } from '@/cube/shared/lib/worker-failure';

import { type Union, type UnionAsked, united } from './drive-union';

/** What the worker answers: what came of it, or why nothing did. */
export type UnionAnswer = Union | { failed: string };

let uniter: Worker | null = null;

/** The page's one worker for this, started at the first call and kept. */
const theUniter = (): Worker =>
  (uniter ??= new Worker(new URL('drive-union-worker.ts', import.meta.url), {
    type: 'module',
  }));

/**
 * `united` in a worker, or on the page where the worker cannot start: a player
 * may sign in long after their page loaded, and a deploy since may have taken the
 * worker's scripts away. Ask again only once it has answered: an answer does not
 * say what was asked.
 */
export async function unitedAside(asked: UnionAsked): Promise<Union> {
  const worker = theUniter();
  const answered = Promise.withResolvers<Union>();
  const listening = new AbortController();
  const { signal } = listening;
  worker.addEventListener(
    'message',
    ({ data }: MessageEvent<UnionAnswer>) => {
      if ('failed' in data) answered.reject(new Error(data.failed));
      else answered.resolve(data);
    },
    { signal },
  );
  worker.addEventListener(
    'error',
    (event) => {
      reportError(new Error(`drive union: ${workerFailure(event)}`));
      worker.terminate();
      uniter = null;
      united(asked).then(answered.resolve, answered.reject);
    },
    { signal },
  );
  worker.postMessage(asked, []);
  try {
    return await answered.promise;
  } finally {
    listening.abort();
  }
}
