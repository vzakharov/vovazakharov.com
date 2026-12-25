/** The critic at work, in a worker of its own: answers one ask at a time. */
import type { Ask } from '../../asks';
import { answered } from './critic';

globalThis.addEventListener('message', ({ data }: MessageEvent<Ask>) => {
  globalThis.postMessage(answered(data), { transfer: [] });
});
