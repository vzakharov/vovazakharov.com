import type { WithKey } from '@/kernel/shared/typings';

import type { Song } from '../../songs';
import type { Stereo } from '../model/tape';

/** Pieces of songs, each asked for by its key: so many samples from a certain one on. */
export type Tapes = {
  question: WithKey & {
    song: Song;
    rate: number;
    fromSample: number;
    count: number;
  };
  answer: WithKey & { piece: Stereo };
};
