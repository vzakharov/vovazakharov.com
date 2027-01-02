import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { seconds } from '../../../scene/index.test-only';
import { STOOD } from '../../figure';
import { type Wait, waitHeard, waiting } from './waiting';

const waits = Array.from(
  { length: 40 },
  (_, waitNth): Wait => ({
    night: 7,
    waitNth,
    from: 100 * waitNth,
    to: 100 * waitNth + 2 + 0.9 * waitNth,
  }),
);

/** When her toe is heard to come down, and how loud. */
const tapsOf = (wait: Wait): Array<readonly [at: number, loudness: number]> =>
  waitHeard(wait).flatMap(([cue, at, loudness]) =>
    cue === 'slap' ? [[at, loudness] as const] : [],
  );

describe('a wait', () => {
  it('begins and ends with her as she stands, her eye gone whole times round', () => {
    for (const wait of waits) {
      for (const at of [wait.from, wait.to]) {
        const { spin, ...pose } = waiting(wait, at);
        for (const [part, by] of Object.entries(pose)) {
          const stood = { ...STOOD }[part];
          assert.ok(
            stood !== undefined && Math.abs(by - stood) < 1e-6,
            `${part} is ${String(by)} at ${String(at)}`,
          );
        }
        assert.ok(Math.abs(Math.sin(spin / 2)) < 1e-6);
      }
    }
  });

  it('is tapped through ever quicker and ever louder', () => {
    for (const wait of waits.slice(4)) {
      const taps = tapsOf(wait);
      assert.ok(taps.length > 5, String(taps.length));
      const gaps = taps.slice(1).map(([at], nth) => at - (taps[nth]?.[0] ?? 0));
      for (const [nth, gap] of gaps.entries()) {
        assert.ok(gap > 0.1);
        assert.ok(nth === 0 || gap < (gaps[nth - 1] ?? 0));
      }
      const louds = taps.map(([, loudness]) => loudness);
      assert.deepEqual(
        louds,
        louds.toSorted((a, b) => a - b),
      );
      assert.ok(taps.every(([at]) => at > wait.from && at < wait.to));
    }
  });

  it('has her toe up before every tap and down at it', () => {
    for (const wait of waits.slice(4)) {
      const upAt = (t: number) => STOOD.rightTip - waiting(wait, t).rightTip;
      for (const [at] of tapsOf(wait)) {
        assert.ok(upAt(at - 0.05) > 0.05, String(upAt(at - 0.05)));
        assert.ok(upAt(at + 0.001) < 0.01, String(upAt(at + 0.001)));
      }
    }
  });

  it('is over in stillness, and no two long ones are spent alike', () => {
    const spent = waits.slice(20).map((wait) => {
      const rest = wait.to - 0.9;
      assert.ok(tapsOf(wait).every(([at]) => at <= rest + 1e-6));
      return JSON.stringify(
        seconds(wait.from, wait.from + 18, 0.5).map(
          (t) => waiting({ ...wait, to: wait.from + 20 }, t).turn,
        ),
      );
    });
    assert.ok(new Set(spent).size > spent.length / 2);
  });
});
