import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pacing } from './pacing';

/** Seconds of speech in one message. */
const LASTS = 0.08;

type Told = { at: number; late?: number; isSilent?: boolean };

/** When each of `told` is sounded, each coming as soon as it is said, and so much later. */
function dues(told: readonly Told[]) {
  const pace = pacing();
  return told.map(({ at, late = 0, isSilent = false }) => {
    const now = at + LASTS + late;
    return { now, due: pace.due({ at, lasts: LASTS, isSilent }, now) };
  });
}

const steady = (from: number, to: number): Told[] =>
  Array.from({ length: to - from }, (_, i) => ({ at: (from + i) * LASTS }));

/** How long after it was said the last of `told` is sounded. */
function lagOf(told: readonly Told[]): number {
  const last = dues(told).at(-1);
  assert.ok(last !== undefined && last.due !== null);
  return last.due - last.now;
}

describe('pacing', () => {
  it('sounds messages one after another as they were said', () => {
    const at = dues(steady(0, 20)).map(({ due }) => due ?? Number.NaN);
    for (const [i, due] of at.entries()) {
      if (i > 0) assert.ok(Math.abs(due - (at[i - 1] ?? 0) - LASTS) < 1e-9);
    }
  });

  it('takes a small lateness without a gap', () => {
    const told = steady(0, 20).map((one, i) => ({
      ...one,
      late: i % 3 === 1 ? 0.09 : 0,
    }));
    const at = dues(told).map(({ due }) => due ?? Number.NaN);
    for (const [i, due] of at.entries()) {
      if (i > 0) assert.ok(Math.abs(due - (at[i - 1] ?? 0) - LASTS) < 1e-9);
    }
  });

  it('never sounds a message before it comes, nor two at once', () => {
    let ends = 0;
    const told = steady(0, 40).map((one, i) => ({
      ...one,
      late: i === 10 ? 0.5 : i === 11 ? 0.42 : 0,
    }));
    for (const { now, due } of dues(told)) {
      if (due === null) continue;
      assert.ok(due >= now);
      assert.ok(due >= ends - 1e-9);
      ends = due + LASTS;
    }
  });

  it('catches up in the silences after falling behind', () => {
    const late = { ...steady(0, 1)[0], at: 10 * LASTS, late: 0.5 };
    const speech = [...steady(0, 10), late, ...steady(11, 20)];
    assert.ok(lagOf(speech) > 0.4);
    const silence = steady(20, 30).map((one) => ({ ...one, isSilent: true }));
    assert.ok(lagOf([...speech, ...silence, ...steady(30, 31)]) < 0.23);
  });

  it('starts another press after the last has ended, though its hush was lost', () => {
    const pace = pacing();
    const long = { at: 5, lasts: LASTS, isSilent: false };
    const first = pace.due(long, 1);
    const next = pace.due({ ...long, at: 0 }, 1.01);
    assert.ok(first !== null && next !== null);
    assert.ok(next >= first + LASTS - 1e-9);
  });
});
