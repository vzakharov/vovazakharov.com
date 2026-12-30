import { openAsking } from '@/cube/shared/web-worker';
import { maze, planted, roomKey } from '@/cube/entities/world';
import {
  type StrollAsked,
  strollIn,
  type Visit,
} from '@/cube/features/creatures';

import type { Strolls } from './strolls-protocol';

/** The strolls found, and the last asked for of those still sought. */
const found = new Map<string, readonly Visit[]>();
const sought = new Map<string, Promise<void>>();

const walker = openAsking<Strolls>(
  'strolls',
  () =>
    new Worker(new URL('strolls-worker.ts', import.meta.url), {
      type: 'module',
    }),
  ({ key, visits }) => {
    found.set(key, visits);
    return key;
  },
);

async function seek(key: string, asked: StrollAsked): Promise<void> {
  await walker.ask(key, () => ({ key, asked }));
  // With no worker, at the cost of frames.
  if (!found.has(key)) {
    found.set(key, await strollIn(planted, maze(planted), asked));
  }
  sought.delete(key);
}

/** The rooms of the stroll `asked` about in the planted world, the same array each time; null while they are sought, which the first call begins. */
export function strolled(asked: StrollAsked): readonly Visit[] | null {
  const { name, night, hangsIn } = asked;
  const key = `${name} ${String(night)} ${roomKey(hangsIn)}`;
  const visits = found.get(key);
  if (visits !== undefined) return visits;
  if (!sought.has(key)) {
    const seeking = seek(key, asked);
    sought.set(key, seeking);
    seeking.catch(reportError);
  }
  return null;
}

/** Resolves once every stroll asked about so far is found. */
export async function strollsFound(): Promise<void> {
  await Promise.all(sought.values());
}
