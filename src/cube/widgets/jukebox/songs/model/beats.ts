import { startsOf, stepsOf } from '@/arcade/entities/theme';

import { metreOf, type Song } from './song';

/** Beats of a song, all its bars'. */
const beatsIn = (song: Song): number => song.bars * metreOf(song).beats.length;

/**
 * The beats of a night's songs, counted on from its first: which one it is at
 * a second, a whole number on each and a share of the way to the next between
 * them, and the second a beat comes at. Before the first song and after the
 * last the beat goes on as it was.
 */
export type Beats = {
  at: (second: number) => number;
  of: (beat: number) => number;
};

/** Told of what it goes by. */
export type WithBeats = { beats: Beats };

/** `song` with the beats there are before it, and the steps of a bar that its beats begin at, the next bar's first with them. */
function countedFrom(before: number, song: Song) {
  const metre = metreOf(song);
  const steps = stepsOf(metre);
  return { song, before, starts: [...startsOf(metre), steps], steps };
}

/** The beats of `songs`, which are end to end. */
export function beatsOf(songs: readonly Song[]): Beats {
  let before = 0;
  const counted = songs.map((song) => {
    const own = countedFrom(before, song);
    before += beatsIn(song);
    return own;
  });
  const [first] = counted;
  if (first === undefined) throw new Error('A night with no song in it');

  const at = (second: number): number => {
    const own = counted.findLast(({ song }) => second >= song.from) ?? first;
    const { song, starts, steps } = own;
    const gone = (second - song.from) / song.stepLasts;
    const bar = Math.floor(gone / steps);
    const inBar = gone - bar * steps;
    const nth = starts.findLastIndex((start) => inBar >= start);
    const [start = 0, next = steps] = starts.slice(Math.max(0, nth));
    const beats = starts.length - 1;
    return (
      own.before +
      bar * beats +
      Math.max(0, nth) +
      (inBar - start) / Math.max(1, next - start)
    );
  };

  const of = (beat: number): number => {
    const own = counted.findLast((each) => beat >= each.before) ?? first;
    const { song, starts, steps } = own;
    const beats = starts.length - 1;
    const gone = beat - own.before;
    const bar = Math.floor(gone / beats);
    const nth = Math.floor(gone - bar * beats);
    const [start = 0, next = steps] = starts.slice(nth);
    const share = gone - bar * beats - nth;
    return (
      song.from +
      (bar * steps + start + share * (next - start)) * song.stepLasts
    );
  };
  return { at, of };
}
