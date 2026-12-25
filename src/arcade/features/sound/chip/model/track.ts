/** What a channel's registers hold through one frame. */
export type Row = {
  /** In semitones, 69 being 440 Hz; of a noise, the pitch of the clock that shakes it. */
  semitone: number;
  /** From 0 to 15. */
  volumeStep: number;
  /**
   * What the wave makes of it: how wide a pulse is, how bright a bell, whether
   * a noise comes round soon enough to hum.
   */
  timbre: number;
};

/** A channel's own shape of wave. */
export type Wave =
  | { shape: 'pulse' }
  | { shape: 'stair' }
  /** Its levels, on [-1, 1], gone through once a cycle. */
  | { shape: 'table'; levels: readonly number[] }
  | { shape: 'noise' }
  /** One sine shaking another, which is `ratio` times as fast and fed back into itself. */
  | { shape: 'bell'; ratio: number; feedback: number };

/** Everything a driver writes to one channel for one sound, frame after frame. */
export type Track = { wave: Wave; rows: readonly Row[] };

export const hzOf = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);
