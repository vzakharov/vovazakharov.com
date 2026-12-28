import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { autoQuality, createSteps, levelFor } from './auto-quality';
import { DETAIL, type Level } from './quality-levels';

/** Milliseconds of a frame the GPU may take: a view well under it is cheap, one over it dear. */
const BUDGET = 12;

/** A view costing `whole` ms at `high`, `fixed` of it whatever the pixels. */
type View = { whole: number; fixed?: number };

type Steps = ReturnType<typeof createSteps>;

/** The level after each of `count` readings `steps` takes of a view. */
const watch = (
  steps: Steps,
  { whole, fixed = 0 }: View,
  count: number,
): Level[] =>
  Array.from({ length: count }, () => {
    steps.read(fixed + (whole - fixed) * DETAIL[steps.level()] ** 2, BUDGET);
    return steps.level();
  });

/** A GPU that tells whether it was last asked to time itself. */
const fakeGpu = (canTime: boolean) => {
  let isTiming = false;
  return {
    isTiming: () => isTiming,
    canTime: () => canTime,
    passTimes: () => null,
    timing: (on: boolean) => {
      isTiming = on;
    },
  };
};

describe('levelFor', () => {
  it('goes down a level where the GPU is over its budget', () => {
    assert.equal(levelFor('high', 14, BUDGET), 'medium');
    assert.equal(levelFor('medium', 14, BUDGET), 'low');
  });

  it('has nothing below low', () => {
    assert.equal(levelFor('low', 60, BUDGET), 'low');
  });

  it('goes up only where the sharper level would fit', () => {
    assert.equal(levelFor('low', 3, BUDGET), 'medium');
    assert.equal(levelFor('low', 7, BUDGET), 'low');
    assert.equal(levelFor('high', 3, BUDGET), 'high');
  });

  it('gives a level up sooner to a smaller budget', () => {
    assert.equal(levelFor('high', 8, BUDGET), 'high');
    assert.equal(levelFor('high', 8, BUDGET / 2), 'medium');
  });
});

describe('createSteps', () => {
  it('leaves a cheap view at high', () => {
    assert.deepEqual(
      new Set(watch(createSteps(), { whole: 4 }, 20)),
      new Set(['high']),
    );
  });

  it('takes a dear view down to low, a whole reading at each level', () => {
    assert.deepEqual(watch(createSteps(), { whole: 40 }, 4), [
      'medium',
      'medium',
      'low',
      'low',
    ]);
  });

  it('comes to rest on any one view', () => {
    for (let whole = 1; whole <= 80; whole += 0.5) {
      for (const share of [0, 0.3, 0.8]) {
        const view = { whole, fixed: whole * share };
        const steps = createSteps();
        watch(steps, view, 20);
        assert.equal(
          new Set(watch(steps, view, 40)).size,
          1,
          JSON.stringify(view),
        );
      }
    }
  });

  it('sharpens again on a cheap view, though not for a glance at one', () => {
    const steps = createSteps();
    watch(steps, { whole: 40 }, 10);
    watch(steps, { whole: 4 }, 2);
    assert.equal(steps.level(), 'low');
    watch(steps, { whole: 40 }, 1);
    watch(steps, { whole: 4 }, 2);
    assert.equal(steps.level(), 'low');
    watch(steps, { whole: 4 }, 6);
    assert.equal(steps.level(), 'high');
  });
});

describe('autoQuality', () => {
  // Whether it is on outlives the walk it was made for.
  afterEach(() => {
    autoQuality(fakeGpu(true)).turn(false);
  });

  it('times the GPU while it or a meter reads it', () => {
    const gpu = fakeGpu(true);
    const { timed, turn } = autoQuality(gpu);
    assert.equal(gpu.isTiming(), false);
    timed.timing(true);
    turn(true);
    timed.timing(false);
    assert.equal(gpu.isTiming(), true);
    timed.timing(true);
    turn(false);
    assert.equal(gpu.isTiming(), true);
    timed.timing(false);
    assert.equal(gpu.isTiming(), false);
  });

  it('stays on for the next walk', () => {
    autoQuality(fakeGpu(true)).turn(true);
    const gpu = fakeGpu(true);
    assert.equal(autoQuality(gpu).isOn(), true);
    assert.equal(gpu.isTiming(), true);
  });

  it('refuses to go on over a GPU that cannot be timed', () => {
    const { isOn, turn } = autoQuality(fakeGpu(false));
    assert.throws(() => {
      turn(true);
    }, /does not tell/);
    assert.equal(isOn(), false);
  });
});
