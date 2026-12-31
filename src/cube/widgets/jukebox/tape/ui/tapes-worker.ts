/** Writes the jukebox's songs and plays them to samples off the page's own thread, a piece at a time. */
import { answerWith } from '@/cube/shared/web-worker';

import { tapesKept } from '../lib/tapes';
import type { Tapes } from './tapes-protocol';

const tapes = tapesKept();

answerWith<Tapes>(({ key, song, rate, fromSample, count }) => {
  const piece = tapes(song, rate)(fromSample, count);
  return {
    answer: { key, piece },
    transfer: piece.map(({ buffer }) => buffer),
  };
});
