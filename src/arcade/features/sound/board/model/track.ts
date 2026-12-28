/** At a pitch, 69 being 440 Hz; a noise's is that of the clock that shakes it. */
export type Pitched = { semitone: number };

/**
 * With what a wave has besides its pitch: how wide a pulse is, how bright a
 * bell, whether a noise comes round soon enough to hum.
 */
export type Timbred = { timbre: number };

/** What a channel's registers hold through one frame, `volumeStep` from 0 to 15. */
export type Row = Pitched & Timbred & { volumeStep: number };

/** A channel's own shape of wave. */
export type Wave =
  | { shape: 'pulse' }
  | { shape: 'stair' }
  /** Its levels, on [-1, 1], gone through once a cycle. */
  | { shape: 'table'; levels: readonly number[] }
  | { shape: 'noise' }
  /** One sine shaking another, which is `ratio` times as fast and fed back into itself. */
  | { shape: 'bell'; ratio: number; feedback: number };

export type Waved = { wave: Wave };

/** Everything a driver writes to one channel for one sound, frame after frame. */
export type Track = Waved & { rows: readonly Row[] };

export const hzOf = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);
