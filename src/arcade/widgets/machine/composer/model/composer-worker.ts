/** The composer at work, in a worker of its own. */
import type { SoundAsk } from '../../asks';
import { composerOf } from './composer';

const compose = composerOf();

globalThis.addEventListener('message', ({ data }: MessageEvent<SoundAsk>) => {
  globalThis.postMessage(compose(data), { transfer: [] });
});
