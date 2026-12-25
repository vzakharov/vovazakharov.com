/** The composer at work, in a worker of its own. */
import { composerOf } from './composer';
import type { SoundAsk } from './sound-asks';

const compose = composerOf();

globalThis.addEventListener('message', ({ data }: MessageEvent<SoundAsk>) => {
  globalThis.postMessage(compose(data), { transfer: [] });
});
