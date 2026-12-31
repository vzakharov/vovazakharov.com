import { DRUMS, type Piece } from '../config/drums';
import { PLUCKED } from '../config/plucked';
import { STRUCK_AND_HELD } from '../config/struck-and-held';
import { evened } from './bodies';
import { drumBeat, type Tuning } from './drum';
import { heldNote } from './held';
import type { Voice } from './kinds';
import { pluckedNote } from './plucked';
import { struckNote } from './struck';

/** What a player of the band may have in their hands. */
const INSTRUMENTS = { ...STRUCK_AND_HELD, ...PLUCKED } as const;
export type InstrumentName = keyof typeof INSTRUMENTS;

/** Seconds of a held note that are made: one longer than that is taken up again. */
export const HELD_FOR = 4;

const LEFT_FOR = 3.2;

/** The hertz of a pitch in semitones, 69 the A that is tuned to. */
const hertzOf = (semitone: number): number => 440 * 2 ** ((semitone - 69) / 12);

function noteOf(voice: Voice, hertz: number, rate: number): Float32Array {
  switch (voice.way) {
    case 'held': {
      return heldNote(voice, hertz, HELD_FOR, rate);
    }
    case 'struck': {
      return struckNote(voice, hertz, LEFT_FOR, rate);
    }
    case 'plucked': {
      const { rings } = voice;
      return pluckedNote(voice, hertz, Math.min(LEFT_FOR, rings * 1.2), rate);
    }
    default: {
      throw new TypeError(`Not a way: ${String(voice satisfies never)}`);
    }
  }
}

/** Whether a note of `name` sounds for as long as it is played, rather than until it has rung out. */
export const isHeld = (name: InstrumentName): boolean =>
  INSTRUMENTS[name].way === 'held';

/** Seconds in which a note of `name` dies away once it is let go of. */
export const stopsIn = (name: InstrumentName): number =>
  INSTRUMENTS[name].stops;

/** A note of `name`, whole, as loud as any other's. */
export const noted = (
  name: InstrumentName,
  semitone: number,
  rate: number,
): Float32Array =>
  evened(noteOf(INSTRUMENTS[name], hertzOf(semitone), rate), rate);

/** A blow on `piece`, as loud as any other. */
export const beaten = (
  piece: Piece,
  tuning: Tuning,
  rate: number,
): Float32Array => evened(drumBeat(DRUMS[piece], tuning, rate), rate);
