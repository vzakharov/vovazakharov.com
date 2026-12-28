import { mountPlayer } from '../../player';
import { readMode } from '../../stage';
import { cutFor } from '../../story';
import COPY from '../config/messages/en.json';

/**
 * The clip on a page of its own, outside Next: a canvas appended to `<body>`,
 * which the page's own stylesheet stretches over the viewport, playing against
 * the song at `audio`, in the cut and mode `search` asks for — the page's own
 * address unless a bundle fixes one — the story's ident still at `ident`.
 */
export async function mountStandalone(
  audio: string,
  ident: string,
  search: string = globalThis.location.search,
): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', COPY.stage);
  document.body.append(canvas);
  mountPlayer(canvas, readMode(search), await cutFor(search, ident), audio);
}
