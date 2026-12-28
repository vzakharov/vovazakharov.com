import assert from 'node:assert/strict';
import { it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';

import { METRES } from '../config/metres';
import { MODES } from '../config/modes';
import { pitchAt } from '../lib/scale';
import { dressed } from './dress';
import type { Tone } from './motif';
import { stepsOf } from './rhythm';

/** Eight bars on every root there is, a tune of one long tone a bar over them. */
function under(dress: Parameters<typeof dressed>[0], scaleDegree: number) {
  const scale = { tonic: 60, mode: MODES.minor };
  const metre = METRES.common;
  const steps = stepsOf(metre);
  const chords = [0, 1, 2, 3, 4, 5, 6, 0];
  const line: Tone[] = chords.map((_, bar) => ({
    onset: bar * steps,
    stepsLong: steps,
    scaleDegree,
  }));
  const notes = dressed(dress, line, { scale, metre, chords }, rollsOf('1'));
  return { notes, tune: pitchAt(scale, scaleDegree) };
}

for (const dress of ['spin', 'stabs', 'roll'] as const) {
  it(`sets no chord over the tune: ${dress}`, () => {
    for (const degree of [3, 5, 7, 9]) {
      const { notes, tune } = under(dress, degree);
      assert.ok(notes.length > 0);
      for (const note of notes) {
        assert.ok(note.part === 'chord');
        assert.ok(note.semitone + Math.max(0, ...note.also) <= tune);
      }
    }
  });

  it(`leaves the bass its place where the tune is too low for that: ${dress}`, () => {
    for (const note of under(dress, -9).notes) {
      assert.ok(note.part === 'chord' && note.semitone >= 43);
    }
  });
}
