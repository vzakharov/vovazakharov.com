/** Writes what the page's microphone hears, off the page's own thread. */
import { type Dictated, scribe } from '../model/scribe';

const dictate = scribe();

addEventListener('message', ({ data }: MessageEvent<Dictated>) => {
  for (const said of dictate(data)) postMessage(said);
});
