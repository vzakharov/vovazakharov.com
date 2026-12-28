/**
 * Makes one of a player's two copies off the page's own thread: all they ever
 * walked is read, compared and packed each time, which takes many frames.
 */
import { asError } from '@/kernel/shared/lib/error-class';

import { type UnionAsked, united } from './drive-union';
import type { UnionAnswer } from './drive-union-aside';

async function answer(asked: UnionAsked): Promise<void> {
  try {
    const union: UnionAnswer = await united(asked);
    postMessage(union);
  } catch (error) {
    // A throw in a worker reaches no listener of the page's, so it is posted.
    const failed: UnionAnswer = { failed: asError(error).message };
    postMessage(failed);
  }
}

addEventListener('message', ({ data }: MessageEvent<UnionAsked>) => {
  answer(data).catch(reportError);
});
