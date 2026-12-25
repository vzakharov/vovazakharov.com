/** A painter, in a worker of its own. */
export const summonPainter = (): Worker =>
  new Worker(new URL('painter-worker.ts', import.meta.url), { type: 'module' });
