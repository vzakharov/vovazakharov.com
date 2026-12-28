import type { Union, UnionAsked } from './drive-union';

/** What the worker answers: what came of it, or why nothing did. */
export type UnionAnswer = Union | { failed: string };

let uniter: Worker | null = null;

/**
 * The page's one worker for this, started at the first call: a page left open
 * past the next deploy has all its scripts by then.
 */
const theUniter = (): Worker =>
  (uniter ??= new Worker(new URL('drive-union-worker.ts', import.meta.url), {
    type: 'module',
  }));

/** `united` in a worker. Ask again only once it has answered: an answer does not say whose it is. */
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
    ({ message }) => {
      // One that never started answers nobody; the next try has one of its own.
      worker.terminate();
      uniter = null;
      answered.reject(new Error(`drive union: ${message}`));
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
