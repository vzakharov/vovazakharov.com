import type { Rolls } from '@/arcade/shared/rolls';
import type { Scaled, Span } from '@/arcade/entities/theme';

import type { InstrumentName, Part, Piece } from '../../band';
import type { FromBar, Paced } from '../../songs';
import { DESK, KIT, type Placed } from '../config/desk';

/** Something a band plays, at a second of its song. */
type Played = Placed & { soundsAt: number };

type AtPitch = { atSemitone: number };

/** What somebody plays on. */
export type Handed = { by: InstrumentName };

/** How hard something is played, 1 as a rule. */
export type Forced = { vigour: number };

/** A note, its pitch in semitones, 69 the A that is tuned to, held for so many seconds. */
export type Tone = Played & AtPitch & Handed & { heldFor: number };

export type Blow = Played & { piece: Piece };

/** A song written out, each of its kinds in the order it is played. */
export type Written = { tones: readonly Tone[]; blows: readonly Blow[] };

/** Seconds that no hand is nearer than to where the beat is. */
const HUMAN = 0.007;

/** So many bars of a song with a chord to each, and what they are played on. */
export type Bars = Scaled & FromBar & { roots: readonly number[] };

/** Writes down what is played, each step of the song at the second it swings to. */
export type Pen = {
  tones: Tone[];
  blows: Blow[];
  /** Steps to a bar. */
  barSteps: number;
  plays: (part: Part, by: InstrumentName, note: Sounded) => void;
  strikes: (piece: Piece, step: number, vigour: number) => void;
};

/** A note as a player reads it: its pitch, when by the song's steps, how hard, and seconds after the others of its chord. */
type Sounded = Span &
  AtPitch &
  Forced & {
    later?: number;
    /** Where between the ears it is, when not where its part is. */
    rightwards?: number;
  };

/** A pen for a song, `barSteps` to its bar; `leans` is what the song's groove swings. */
export function penOf(
  { stepLasts, swungTo }: Paced,
  barSteps: number,
  leans: 'eighths' | 'sixteenths',
  rolls: Rolls,
): Pen {
  const pair = leans === 'eighths' ? 4 : 2;
  const secondOf = (at: number): number => {
    const whole = Math.floor(at / pair) * pair;
    const half = pair / 2;
    const over = at - whole;
    const swung =
      over < half
        ? (over / half) * swungTo
        : swungTo + ((over - half) / half) * (1 - swungTo);
    return (whole + swung * pair) * stepLasts;
  };
  const tones: Tone[] = [];
  const blows: Blow[] = [];
  const off = (name: string, nth: number): number =>
    2 * rolls.share(`${name}/${String(nth)}`) - 1;
  const late = (name: string, nth: number, at: number): number =>
    Math.max(0, secondOf(at) + HUMAN * off(name, nth));
  return {
    tones,
    blows,
    barSteps,
    plays: (part, by, note) => {
      const {
        onset,
        stepsLong,
        atSemitone,
        vigour,
        later = 0,
        rightwards,
      } = note;
      const nth = tones.length;
      const { loudness, rightwards: own } = DESK[part];
      const soundsAt = late('at', nth, onset) + later;
      tones.push({
        by,
        atSemitone,
        soundsAt,
        heldFor: Math.max(0.04, secondOf(onset + stepsLong) - soundsAt),
        loudness: loudness * vigour * (1 + 0.1 * off('hard', nth)),
        rightwards: rightwards ?? own,
      });
    },
    strikes: (piece, onset, vigour) => {
      const nth = blows.length;
      const { loudness, rightwards } = KIT[piece];
      blows.push({
        piece,
        soundsAt: late('struck', nth, onset),
        loudness: loudness * vigour * (1 + 0.14 * off('struck hard', nth)),
        rightwards,
      });
    },
  };
}
