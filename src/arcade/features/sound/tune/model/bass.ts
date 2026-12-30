import {
  type Bars,
  chordOver,
  endToEnd,
  foldedInto,
  pitchAt,
  startsOf,
  stepsOf,
} from '@/arcade/entities/theme';

import { BASSES, type BassName } from '../config/players';
import { type Note, sung } from './note';

/** The lowest pitch a cabinet has anything to say to. */
const LOWEST = 38;

/** A bass of `name`'s figure under `bars`, stepping into each next chord where the figure asks. */
export function bassOf(name: BassName, bars: Bars): Note[] {
  const { scale, metre, chords } = bars;
  const { cuts, tones } = BASSES[name];
  const steps = stepsOf(metre);
  const starts = startsOf(metre);
  const spans = metre.beats.flatMap((beat, n) =>
    endToEnd(cuts[beat === 6 ? 6 : 4], starts[n]),
  );
  return chords.flatMap((root, bar) => {
    const low = foldedInto(pitchAt(scale, root), LOWEST);
    const [third, fifth] = chordOver(scale, root);
    const next = chords[(bar + 1) % chords.length] ?? 0;
    const ahead = foldedInto(pitchAt(scale, next - 1), LOWEST - 1);
    const notes: Note[] = [];
    for (const [n, span] of spans.entries()) {
      const letter = tones[n % tones.length] ?? 'R';
      if (letter === '.') {
        const held = notes.at(-1);
        if (held !== undefined) held.stepsLong += span.stepsLong;
        continue;
      }
      const pitch = {
        R: low,
        O: low + 12,
        3: low + third,
        5: low + fifth,
        // Only the bar's last note leads on; anywhere else it is the fifth.
        A: n === spans.length - 1 ? ahead : low + fifth,
      }[letter];
      notes.push(
        sung(
          'bass',
          { ...span, onset: bar * steps + span.onset },
          pitch ?? low,
        ),
      );
    }
    return notes;
  });
}
