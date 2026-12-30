import type { Song } from '../../songs';
import { type Tape, tapeOf } from '../model/tape';

/** How many songs are kept on tape: the one that plays, and the one after it. */
const KEPT = 2;

/** Songs' tapes, the last few asked for kept. */
export function tapesKept(): (song: Song, rate: number) => Tape {
  const kept = new Map<string, Tape>();
  return (song, rate) => {
    const { number, from, to } = song;
    const key = [number, from, to, rate].join('/');
    const tape = kept.get(key) ?? tapeOf(song, rate);
    kept.delete(key);
    kept.set(key, tape);
    for (const old of [...kept.keys()].slice(0, -KEPT)) kept.delete(old);
    return tape;
  };
}
