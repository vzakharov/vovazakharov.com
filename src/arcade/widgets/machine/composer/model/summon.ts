/** A composer, in a worker of its own. */
export const summonComposer = (): Worker =>
  new Worker(new URL('composer-worker.ts', import.meta.url), {
    type: 'module',
  });
