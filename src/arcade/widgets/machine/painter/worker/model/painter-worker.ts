/** The painter at work, in a worker of its own. */
import type { PaintAsk } from '../../../asks';
import { painterOf } from './painter';

const paint = painterOf();

globalThis.addEventListener('message', ({ data }: MessageEvent<PaintAsk>) => {
  globalThis.postMessage(paint(data), { transfer: [data.onto.pixels.buffer] });
});
