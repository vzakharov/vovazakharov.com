import type { Rolls } from '@/arcade/shared/rolls';
import {
  chordOver,
  foldedInto,
  pitchAt,
  type Scale,
} from '@/arcade/entities/theme';

import type { InstrumentName } from '../../band';
import type { Chorded, Coloured } from '../../songs';
import { RIFFS } from '../config/desk';
import type { Bars, Forced, Pen } from './bars';
import { chordAt } from './chords';

/** The lowest pitch a bass goes to; one that is not made to go so low plays an octave over it. */
const LOWEST = 31;
const NOT_SO_LOW: ReadonlySet<InstrumentName> = new Set(['cello', 'bassoon']);

/** What the letters of a bass line are over `root`, from `low` up, on the way to `next`. */
function lettersOver(
  scale: Scale,
  root: number,
  next: number,
  low: number,
): Partial<Record<string, number>> {
  const home = foldedInto(pitchAt(scale, root), low);
  const [third, fifth] = chordOver(scale, root);
  return {
    R: home,
    3: home + third,
    5: home + fifth,
    O: home + 12,
    A: foldedInto(pitchAt(scale, next - 1), low - 1),
  };
}

/** How many steps what is struck at `at` of `figure` is held, there being dots after it. */
function heldFrom(figure: string, at: number): number {
  let until = at + 1;
  while (figure[until] === '.') until += 1;
  return until - at;
}

/** What a part plays, a letter to a step. */
type Figured = { figure: string };

/** A bass line of `figure` under `bars`, stepping into the next chord where that asks; `pedal` keeps it at home. */
export function bassed(
  pen: Pen,
  { scale, roots, fromBar }: Bars,
  by: InstrumentName,
  { figure, pedal }: Figured & { pedal: boolean },
): void {
  const low = LOWEST + (NOT_SO_LOW.has(by) ? 12 : 0);
  for (const [n, chord] of roots.entries()) {
    const root = pedal ? 0 : chord;
    const next = pedal ? 0 : (roots[(n + 1) % roots.length] ?? 0);
    const letters = lettersOver(scale, root, next, low);
    const from = (fromBar + n) * pen.barSteps;
    for (let at = 0; at < figure.length; at += 1) {
      const atSemitone = letters[figure[at] ?? '.'];
      if (atSemitone === undefined) continue;
      const stepsLong = heldFrom(figure, at) - 0.25;
      const vigour = at === 0 ? 1 : 0.86;
      pen.plays('bass', by, {
        onset: from + at,
        stepsLong,
        atSemitone,
        vigour,
      });
    }
  }
}

/** The lowest pitch chords are played on. */
const MIDDLE = 53;
/** Seconds from one string to the next as a hand goes over them. */
const STRUM = { 'at once': 0.004, strummed: 0.017, broken: 0 } as const;

type Comping = Chorded & Figured & Forced;

/** The lowest string of a guitar let down for riffs. */
const LET_DOWN = 38;
/** The two who play a riff together: how far apart between the ears, and out of tune by how much of a semitone. */
const TWO = [
  [-0.75, 0.05],
  [0.75, -0.05],
] as const;

/** A riff of `figure` under `bars`, by two guitars: whatever is let go of at once is on `muted`. */
function riffed(
  pen: Pen,
  { scale, roots, fromBar }: Bars,
  by: InstrumentName,
  { figure, vigour, muted }: Comping & { muted: InstrumentName },
): void {
  for (const [n, root] of roots.entries()) {
    const next = roots[(n + 1) % roots.length] ?? 0;
    const letters = lettersOver(scale, root, next, LET_DOWN);
    const from = (fromBar + n) * pen.barSteps;
    for (let at = 0; at < figure.length; at += 1) {
      const stroke = figure[at] ?? '.';
      const isMuted = stroke === 'x';
      const semitone = letters[isMuted || stroke === 'X' ? 'R' : stroke];
      if (semitone === undefined) continue;
      const stepsLong = isMuted ? 0.9 : heldFrom(figure, at) - 0.2;
      const stressed = vigour * (at % 4 === 0 ? 1.6 : 1.3);
      for (const [rightwards, off] of TWO) {
        pen.plays('comp', isMuted ? muted : by, {
          onset: from + at,
          stepsLong,
          atSemitone: semitone + off,
          vigour: stressed,
          rightwards,
        });
      }
    }
  }
}

/** Chords on `figure`, each voiced where the last one was, or a note of them at a time. */
export function comped(
  pen: Pen,
  bars: Bars,
  by: InstrumentName,
  comping: Comping,
): void {
  const muted = RIFFS[by];
  if (muted !== undefined) {
    riffed(pen, bars, by, { ...comping, muted });
    return;
  }
  const { scale, roots, fromBar } = bars;
  const { figure, touch, colour, vigour } = comping;
  let turn = 0;
  for (const [n, root] of roots.entries()) {
    const chord = chordAt(scale, root, colour)
      .map((pitch) => foldedInto(pitch, MIDDLE))
      .toSorted((one, other) => one - other);
    const from = (fromBar + n) * pen.barSteps;
    if (touch === 'broken') {
      for (let at = 0; at < pen.barSteps; at += 2) {
        // Up the chord and over its top, and round again.
        const semitone = chord[turn % chord.length] ?? MIDDLE;
        const over = turn % (2 * chord.length) >= chord.length ? 12 : 0;
        const stressed = figure[at] === 'x' || figure[at] === 'X';
        pen.plays('comp', by, {
          onset: from + at,
          stepsLong: 3.5,
          atSemitone: semitone + over,
          vigour: vigour * (stressed ? 1.25 : 0.9),
        });
        turn += 1;
      }
      continue;
    }
    for (let at = 0; at < figure.length; at += 1) {
      const stroke = figure[at];
      if (stroke !== 'x' && stroke !== 'X') continue;
      const isHeld = stroke === 'X';
      const stepsLong = isHeld ? heldFrom(figure, at) - 0.3 : 1.4;
      const stressed = vigour * (isHeld || at % 4 === 0 ? 1 : 0.85);
      // The more notes a chord has, the softer each.
      const each = stressed / Math.sqrt(chord.length / 3);
      // A hand goes down over the strings, and up again.
      const isUp = Math.floor(at / 2) % 2 === 1;
      const strung = isUp ? chord.toReversed() : chord;
      for (const [nth, atSemitone] of strung.entries()) {
        const later = nth * STRUM[touch];
        const note = { onset: from + at, stepsLong, atSemitone, later };
        pen.plays('comp', by, { ...note, vigour: each });
      }
    }
  }
}

/** Long chords under everything, one that stays from bar to bar held over; each voice is somewhere else between the ears. */
export function padded(
  pen: Pen,
  { scale, roots, fromBar }: Bars,
  by: InstrumentName,
  { colour, vigour }: Coloured & Forced,
): void {
  for (const [n, root] of roots.entries()) {
    if (n > 0 && roots[n - 1] === root) continue;
    let bars = 1;
    while (roots[n + bars] === root) bars += 1;
    const chord = chordAt(scale, root, colour).slice(-4);
    for (const [nth, pitch] of chord.entries()) {
      pen.plays('pad', by, {
        onset: (fromBar + n) * pen.barSteps,
        stepsLong: bars * pen.barSteps - 0.5,
        atSemitone: foldedInto(pitch, MIDDLE + 2),
        vigour,
        rightwards:
          chord.length < 2 ? 0 : -0.65 + (1.3 * nth) / (chord.length - 1),
      });
    }
  }
}

/** An answer to a tune while it rests: a run up or down the chord through the second half of a bar. */
export function answered(
  pen: Pen,
  { scale, roots, fromBar }: Bars,
  by: InstrumentName,
  rolls: Rolls,
): void {
  for (const [n, root] of roots.entries()) {
    if (n % 4 !== 3) continue;
    const chord = chordAt(scale, root, 'triad').map((pitch) =>
      foldedInto(pitch, 65),
    );
    const run = [...chord, (chord[0] ?? 65) + 12].toSorted(
      (one, other) => one - other,
    );
    const goes = rolls.happens(`goes down/${String(n)}`, 0.5)
      ? run.toReversed()
      : run;
    const half = 2 * Math.ceil(pen.barSteps / 4);
    for (const [nth, atSemitone] of goes.entries()) {
      const at = half + nth * 2;
      if (at >= pen.barSteps) break;
      const onset = (fromBar + n) * pen.barSteps + at;
      pen.plays('answer', by, { onset, stepsLong: 2, atSemitone, vigour: 0.9 });
    }
  }
}
