import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { rollsOf } from '@/arcade/shared/rolls';

import { EVERYTHING, tapedPlay } from '../../games.test-kit';
import type { Put } from './tape';

const RATE = 22_050;

/** The first machine there is of each sound board. */
const MACHINES = ((): Map<string, string> => {
  const found = new Map<string, string>();
  for (let n = 0; n < 60; n += 1) {
    const rolls = rollsOf(String(n));
    const { rig } = tapedPlay({ design: EVERYTHING, rolls }, 0.6, {}, RATE);
    if (!found.has(rig.chip.board)) found.set(rig.chip.board, String(n));
  }
  return found;
})();

const machineOf = (number: string) => ({
  design: EVERYTHING,
  rolls: rollsOf(number),
});

/** A play in which everything there is happens, over and over. */
const BUSY = {
  told: Array.from(
    { length: 60 },
    (_, n) =>
      [
        3 + n / 6,
        (
          [
            'deed',
            'end',
            'tally',
            'turn',
            'score',
            'bounce',
            'die',
            'close',
          ] as const
        )[n % 8] ?? 'deed',
        n % 7,
      ] as const,
  ),
  stands: (at: number) => ({
    progress: Math.min(1, at / 12),
    scared: at > 9 && at < 11,
    status: at > 14 ? ('won' as const) : ('playing' as const),
  }),
};

function peakOf(samples: Float32Array): number {
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  return peak;
}

const powerOf = (samples: Float32Array): number =>
  samples.reduce((sum, sample) => sum + sample ** 2, 0) / samples.length;

describe('conduct', () => {
  it('meets every board there is', () => {
    assert.equal(MACHINES.size, 7);
  });

  for (const [board, number] of MACHINES) {
    it(`keeps ${board} under -6 dB of full scale, off no rest, and silent once stopped`, () => {
      const { samples } = tapedPlay(machineOf(number), 17, BUSY, RATE);
      assert.ok(peakOf(samples) < 0.5, String(peakOf(samples)));
      assert.ok(powerOf(samples) > 1e-4);
      const sum = samples.reduce((all, sample) => all + sample, 0);
      assert.ok(Math.abs(sum / samples.length) < 1e-3);
      assert.equal(peakOf(samples.subarray(16.52 * RATE)), 0);
    });
  }

  it('sounds the same for the same play', () => {
    const [one, other] = [1, 2].map(
      () => tapedPlay(machineOf('3'), 8, BUSY, RATE).samples,
    );
    assert.deepEqual(one, other);
  });

  it('sounds what happened over the tune', () => {
    for (const number of MACHINES.values()) {
      const told = [[4, 'end', 1]] as const;
      const bare = tapedPlay(machineOf(number), 6, {}, RATE).samples;
      const heard = tapedPlay(machineOf(number), 6, { told }, RATE).samples;
      const before = 4 * RATE - 1;
      assert.deepEqual(heard.subarray(0, before), bare.subarray(0, before));
      const apart = heard.map((sample, n) => sample - (bare[n] ?? 0));
      assert.ok(peakOf(apart) > 0.02);
    }
  });
});

/** The `nth` call of a machine, made to its end. */
function figured(number: string, nth: number): readonly Put[] {
  const { calls } = tapedPlay(machineOf(number), 0.6, {}, RATE);
  const making = calls.figure(nth);
  for (;;) {
    const step = making.next();
    if (step.done === true) return step.value;
  }
}

describe('calls', () => {
  it('are the same figure for whoever hears the same call', () => {
    for (const number of MACHINES.values()) {
      for (const nth of [0, 1, 17]) {
        const puts = figured(number, nth);
        assert.ok(puts.length > 0);
        assert.deepEqual(puts, figured(number, nth));
      }
    }
  });

  it('leave more silence than sound', () => {
    for (const number of MACHINES.values()) {
      const { calls } = tapedPlay(machineOf(number), 0.6, {}, RATE);
      const ends = figured(number, 3).map(
        ({ samples, startsAt: at, endsAt: until }) =>
          Math.min(until, at + samples.length / RATE),
      );
      assert.ok(Math.max(...ends) < calls.period / 2);
      assert.ok(calls.callPhase >= 0 && calls.callPhase <= calls.period);
    }
  });
});
