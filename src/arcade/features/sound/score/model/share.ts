import type { Chip } from '../../board';
import type { Note } from '../../tune';

/** Which of two notes on one channel has it. */
const RANKS: Record<Note['part'], number> = {
  lead: 3,
  bass: 2,
  drums: 1,
  chord: 0,
};

/** Steps a note is left to sound before a lesser one may take its channel. */
const HEARD = 2;

/** Steps a note of the tune lasts to be broken into a chord with what would sound beside it. */
const BROKEN = 4;

/**
 * `notes` in order and one at a time on each of the chip's channels, as few as
 * it has: a lesser part speaks only where a greater one has been heard, a
 * chord that begins with a long note of the tune is broken into it, and every
 * note stops where the next on its channel begins.
 */
export function shared(
  notes: readonly Note[],
  channels: Chip['channels'],
): Note[] {
  const inOrder = notes.toSorted(
    (one, other) =>
      one.onset - other.onset || RANKS[other.part] - RANKS[one.part],
  );
  const last = new Map<number, Note>();
  const kept: Note[] = [];
  for (const note of inOrder) {
    const channel = channels[note.part];
    const before = last.get(channel);
    if (before !== undefined) {
      const isUnder = RANKS[note.part] < RANKS[before.part];
      const since = note.onset - before.onset;
      if (since === 0) {
        if (
          before.part === 'lead' &&
          note.part === 'chord' &&
          before.stepsLong >= BROKEN
        ) {
          const apart = note.semitone - before.semitone;
          before.also = [apart, ...note.also.map((more) => apart + more)];
        }
        continue;
      }
      if (isUnder && since < Math.min(HEARD, before.stepsLong)) continue;
      before.stepsLong = Math.min(before.stepsLong, since);
    }
    const own = { ...note };
    kept.push(own);
    last.set(channel, own);
  }
  return kept;
}
