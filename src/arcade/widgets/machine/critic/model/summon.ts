/** A critic, in a worker of its own. */
export const summonCritic = (): Worker =>
  new Worker(new URL('critic-worker.ts', import.meta.url), { type: 'module' });
