import COPY from '../config/messages/en.json';
import { readMode } from '../lib/stage-fit';
import { cutFor } from './cuts';
import { mountPlayer } from './player';

/**
 * The clip on a page of its own, outside Next: a canvas appended to `<body>`,
 * which the page's own stylesheet stretches over the viewport, playing against
 * the song at `audio`.
 */
export function mountStandalone(audio: string): void {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', COPY.stage);
  document.body.append(canvas);
  const { search } = globalThis.location;
  mountPlayer(canvas, readMode(search), cutFor(search), audio);
}
