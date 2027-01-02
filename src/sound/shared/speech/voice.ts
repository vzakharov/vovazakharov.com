import type { Seeded } from '@/kernel/shared/typings';

/**
 * What the sound starts as: a throat's pulses; breath alone; a buzzer's
 * pulses; or no source at all, three pure tones riding the resonances.
 */
export const SOURCES = ['throat', 'whisper', 'buzz', 'whistle'] as const;

export type Source = (typeof SOURCES)[number];

/** How high a voice is. */
export type Pitched = {
  /** The pitch it speaks around, in hertz. */
  hertz: number;
  /** How far the pitch follows the line's tune, 0 to 1: 0 is a monotone. */
  lilt: number;
};

/** How a voice sounds, whoever's it is and wherever it comes out. */
export type Timbre = Pitched & {
  source: Source;
  /** The throat's size as a scale on every resonance: 1 is a grown man's. */
  tract: number;
  /** How fast it speaks: 1 is unhurried, less is slower. */
  tempo: number;
  /** How much air leaks through the voice, 0 to 1. */
  airy: number;
  /** How unsteady the pitch and loudness are, 0 to 1: 1 is a living throat. */
  unsteady: number;
  /**
   * How torn it is, 0 to 1: every second cycle of the folds failing and the
   * loudness shaking faster than an ear can follow, which is what tells a
   * scream from a loud note. A voice that says nothing of it is whole.
   */
  rough?: number;
  /**
   * Whether its folds snap shut as quickly however seldom they come to, which
   * is what tells a creak from a deep voice. Without it, they only slow down.
   */
  creaky?: boolean;
};

/** Somebody's: `seed`, a whole number, is what its breath and hisses are grown from. */
export type Voice = Timbre & Seeded;

/** Something said in a voice. */
export type Voiced = { voice: Voice };
