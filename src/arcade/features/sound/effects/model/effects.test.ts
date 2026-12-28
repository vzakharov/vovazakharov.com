import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';
import { finished } from '@/arcade/shared/steps';
import { type Design, HAPPENINGS } from '@/arcade/entities/game';

import { chipOf, type Row } from '../../board';
import { scoreOf } from '../../score';
import { EVERYTHING } from '../../stage/index.test-only';
import { type Effect, type Effects, effectsOf } from './effects';

const GAME = {
  temper: { threat: 0.4, haste: 0.4, calm: 0.4, puzzle: 0.4 },
  gist: 'none walk open',
  beat: null,
};
const MACHINES = Array.from({ length: 24 }, (_, n) => String(n));
const KINDS = EVERYTHING.kinds.map((_, kind) => kind);
const [YOURS, FOE] = [0, 5];

function effectsFor(machine: string, design: Design = EVERYTHING): Effects {
  const rolls = rollsOf(machine);
  const chip = chipOf(rolls.under('chip'));
  const { scale } = finished(scoreOf(GAME, chip, rolls.under('score')));
  return effectsOf(design, chip, scale, rolls.under('effects'));
}

const rowsOf = ({ tone, burst }: Effect): Row[] => [
  ...(tone?.rows ?? []),
  ...(burst?.rows ?? []),
];

/** The pitch an effect is at on the whole, of what of it is heard. */
function heightOf(effect: Effect): number {
  const heard = (effect.tone?.rows ?? []).filter(
    ({ volumeStep }) => volumeStep > 1,
  );
  return heard.reduce((sum, { semitone }) => sum + semitone, 0) / heard.length;
}

const FRESH = { progress: 0, nth: 0 };

describe('effectsOf', () => {
  it('has a sound for whatever happens to whatever kind', () => {
    for (const machine of MACHINES) {
      const effects = effectsFor(machine);
      for (const what of HAPPENINGS) {
        for (const kind of KINDS) {
          const effect = effects(what, kind, { progress: 0.5, nth: 3 });
          const rows = rowsOf(effect);
          assert.ok(rows.some(({ volumeStep }) => volumeStep > 4));
          assert.ok(
            rows.length < 160,
            `${what} is ${String(rows.length)} long`,
          );
          for (const { semitone, volumeStep } of rows) {
            assert.ok(
              Number.isFinite(semitone) && volumeStep >= 0 && volumeStep <= 15,
            );
          }
        }
      }
    }
  });

  it('tells two kinds apart by ear', () => {
    for (const machine of MACHINES) {
      const effects = effectsFor(machine);
      for (const what of ['end', 'turn', 'bring', 'take'] as const) {
        const told = KINDS.map((kind) =>
          JSON.stringify(rowsOf(effects(what, kind, FRESH))),
        );
        assert.equal(new Set(told).size, KINDS.length);
      }
    }
  });

  it('climbs as the aim comes near', () => {
    for (const machine of MACHINES) {
      const effects = effectsFor(machine);
      const heights = [0, 0.35, 0.7, 1].map((progress) =>
        heightOf(effects('tally', 1, { progress, nth: 0 })),
      );
      assert.deepEqual(
        heights,
        heights.toSorted((one, other) => one - other),
      );
      assert.equal(new Set(heights).size, heights.length);
    }
  });

  it('puts the end of the player over all else, and falls', () => {
    for (const machine of MACHINES) {
      const effects = effectsFor(machine);
      const end = effects('die', YOURS, FRESH);
      for (const what of HAPPENINGS) {
        if (what === 'die') continue;
        assert.ok(effects(what, FOE, FRESH).matters < end.matters);
      }
      const heard = (end.tone?.rows ?? []).filter(
        ({ volumeStep }) => volumeStep > 1,
      );
      const [first, last] = [heard[0], heard.at(-1)];
      assert.ok(first && last && last.semitone < first.semitone - 10);
    }
  });

  it('says the same thing a little differently each time', () => {
    const effects = effectsFor('7', {
      ...EVERYTHING,
      deed: { do: 'lay', kind: 3, most: 1, lull: 5, spends: 0 },
    });
    const heights = [0, 1, 2, 3, 4, 5].map((nth) =>
      heightOf(effects('deed', YOURS, { progress: 0, nth })),
    );
    assert.equal(new Set(heights).size, heights.length);
    assert.ok(Math.max(...heights) - Math.min(...heights) < 1);
  });
});
