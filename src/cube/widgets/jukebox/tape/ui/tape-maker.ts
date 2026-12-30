import { openAsking } from '@/cube/shared/web-worker';

import { tapesKept } from '../lib/tapes';
import type { Stereo } from '../model/tape';
import type { Tapes } from './tapes-protocol';

const made = new Map<string, Stereo>();
const own = tapesKept();

const { ask } = openAsking<Tapes>(
  'jukebox',
  () =>
    new Worker(new URL('tapes-worker.ts', import.meta.url), {
      type: 'module',
    }),
  ({ key, piece }) => {
    made.set(key, piece);
    return key;
  },
);

/**
 * A piece of a song made by the page's one worker for them, or with none by the
 * page itself, at the cost of frames; no piece is to be asked for again before
 * it is there. Browser only.
 */
export async function tapeMade(question: Tapes['question']): Promise<Stereo> {
  const { key, song, rate, fromSample, count } = question;
  await ask(key, () => question);
  const piece = made.get(key) ?? own(song, rate)(fromSample, count);
  made.delete(key);
  return piece;
}
