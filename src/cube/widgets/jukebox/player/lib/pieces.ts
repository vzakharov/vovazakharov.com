import type { WithKey } from '@/kernel/shared/typings';

import type { Song } from '../../songs';

/** Seconds of a song that are made and played at a time. */
export const PIECE_LASTS = 4;

/** Seconds a song's last notes ring on past its end, under the next one. */
const TAIL = 3;

/** Seconds ahead that music is asked for, so that it is there by the time it is due. */
const AHEAD = 7;

/** Seconds before its end that a piece is as good as over, for one that has ended a little early by the sound's own clock not to be begun again. */
const SPENT = 0.2;

/** A piece of a song: the `nth` of them, at a second of the night. */
export type Piece = WithKey & {
  tune: Song;
  nthPiece: number;
  opensAt: number;
};

/** The pieces there are of `song`, in order. */
const piecesOf = (song: Song): Piece[] =>
  Array.from(
    { length: Math.ceil((song.to - song.from + TAIL) / PIECE_LASTS) },
    (_, nth) => ({
      key: `${song.number}/${String(nth)}`,
      tune: song,
      nthPiece: nth,
      opensAt: song.from + nth * PIECE_LASTS,
    }),
  );

/** What of `songs` is sounding at a second of their night, or is about to: the most pressing first. */
export const wantedAt = (songs: readonly Song[], second: number): Piece[] =>
  songs
    .filter(({ from, to }) => second < to + TAIL && from < second + AHEAD)
    .flatMap((song) => piecesOf(song))
    .filter(
      ({ opensAt }) =>
        opensAt + PIECE_LASTS > second + SPENT && opensAt < second + AHEAD,
    )
    .toSorted((one, other) => one.opensAt - other.opensAt);
