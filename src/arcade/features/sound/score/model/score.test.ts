import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';
import { finished } from '@/arcade/shared/steps';

import { chipOf } from '../../board';
import type { Note, Passage } from '../../tune';
import { type Score, scoreOf } from './score';

type Scored = Parameters<typeof scoreOf>[0];

const GAME: Scored = {
  temper: { threat: 0.4, haste: 0.4, calm: 0.4, puzzle: 0.4 },
  gist: 'none walk open',
  beat: null,
};
const MACHINES = Array.from({ length: 80 }, (_, n) => String(n));

const chipFor = (machine: string) => chipOf(rollsOf(machine).under('chip'));
const scoreFor = (machine: string, game: Partial<Scored> = {}): Score =>
  finished(
    scoreOf(
      { ...GAME, ...game },
      chipFor(machine),
      rollsOf(machine).under('score'),
    ),
  );

const passagesOf = ({ loop, scared, jingles }: Score): Passage[] => [
  ...loop,
  scared,
  ...Object.values(jingles),
];

/** The pitches of a loop's tune, in order. */
const tuneIn = ({ loop }: Score): number[] =>
  loop.flatMap(({ notes }) =>
    notes.flatMap((note) => (note.part === 'lead' ? [note.semitone] : [])),
  );

const TUNES = new Set<Score['kind']>(['tune', 'groove', 'round', 'drift']);
const tunes = MACHINES.map((machine) => scoreFor(machine)).filter(({ kind }) =>
  TUNES.has(kind),
);

describe('scoreOf', () => {
  it('is the same for the same dice', () => {
    for (const machine of MACHINES.slice(0, 20)) {
      assert.deepEqual(scoreFor(machine), scoreFor(machine));
    }
  });

  it('gives no two machines one tune', () => {
    const told = tunes.map((score) => tuneIn(score).join(' '));
    assert.equal(new Set(told).size, told.length);
  });

  it('gives two games of one machine one keynote and a tune each', () => {
    for (const machine of MACHINES.slice(0, 20)) {
      const [one, other] = ['none walk open', 'last ship caves'].map((gist) =>
        scoreFor(machine, { gist }),
      );
      assert.equal(one?.scale.tonic, other?.scale.tonic);
      assert.notDeepEqual(one?.loop, other?.loop);
    }
  });

  it('keeps every note on a step of its passage, and within it', () => {
    for (const machine of MACHINES) {
      for (const { stepCount: steps, notes } of passagesOf(scoreFor(machine))) {
        assert.ok(notes.length > 0);
        for (const { onset: at, stepsLong } of notes) {
          assert.ok(Number.isInteger(at) && at >= 0 && at < steps);
          assert.ok(stepsLong > 0 && at + stepsLong <= steps + 1e-9);
        }
      }
    }
  });

  it('asks a channel for one note at a time', () => {
    for (const machine of MACHINES) {
      const { channels } = chipFor(machine);
      for (const { notes } of passagesOf(scoreFor(machine))) {
        const last = new Map<number, Note>();
        for (const note of notes) {
          const before = last.get(channels[note.part]);
          assert.ok(
            !before || before.onset + before.stepsLong <= note.onset + 1e-9,
          );
          last.set(channels[note.part], note);
        }
      }
    }
  });

  it('goes round in no less than a verse and no more than a minute and a half', () => {
    for (const { loop } of tunes) {
      let seconds = 0;
      for (const { stepCount: steps, tempo: pace } of loop)
        seconds += steps * pace.easy;
      assert.ok(seconds > 15 && seconds < 90, String(seconds));
    }
  });

  it('writes tunes a voice can follow: mostly steps, few leaps, two octaves at most', () => {
    for (const score of tunes) {
      const pitches = tuneIn(score);
      const leaps = pitches
        .slice(1)
        .map((pitch, n) => Math.abs(pitch - (pitches[n] ?? pitch)));
      const near = leaps.filter((leap) => leap <= 5).length;
      assert.ok(near / leaps.length > 0.7, `${score.kind} ${score.mode}`);
      assert.ok(Math.max(...pitches) - Math.min(...pitches) <= 24);
    }
  });

  it('takes the beat of a game that goes in beats', () => {
    for (const machine of MACHINES.slice(0, 40)) {
      const { kind, loop } = scoreFor(machine, { beat: 0.15 });
      if (!TUNES.has(kind)) continue;
      for (const { tempo: pace } of loop) {
        assert.deepEqual(pace, { easy: 0.15, pressed: 0.15 });
      }
    }
  });
});
