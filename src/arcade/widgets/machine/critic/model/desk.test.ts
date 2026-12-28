import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { WithKey } from '@/kernel/shared/typings';

import type { Stepped } from '@/arcade/shared/steps';

import { deskOf } from './desk';

/** Longer than a desk works on end, so that it looks up after each step. */
const LONG = 60;

function busyFor(ms: number): void {
  const until = performance.now() + ms;
  while (performance.now() < until);
}

/** A desk whose every work is three long steps, what was done at it, and a way to let it work one stretch. */
function desk() {
  const steps: string[] = [];
  const done: string[] = [];
  const waiting: Array<() => void> = [];
  function* begun({ key }: WithKey): Stepped<string> {
    for (let nth = 0; nth < 3; nth += 1) {
      steps.push(key);
      busyFor(LONG);
      yield;
    }
    return key;
  }
  const { take, order } = deskOf({
    begun,
    done: (key) => {
      done.push(key);
    },
    later: (next) => {
      waiting.push(next);
    },
  });
  const work = (stretches: number): void => {
    for (let nth = 0; nth < stretches; nth += 1) waiting.shift()?.();
  };
  return { take, order, work, steps, done };
}

describe('deskOf', () => {
  it('does one thing at a time, in the order they are wanted', () => {
    const { take, order, work, steps, done } = desk();
    for (const key of ['far', 'near']) take({ key });
    order(['near', 'far']);
    work(12);
    assert.deepEqual(done, ['near', 'far']);
    assert.deepEqual(steps, ['near', 'near', 'near', 'far', 'far', 'far']);
  });

  it('puts aside what is under way for something nearer, and goes on with it from there', () => {
    const { take, order, work, steps, done } = desk();
    take({ key: 'far' });
    order(['far']);
    work(2);
    take({ key: 'near' });
    order(['near', 'far']);
    work(12);
    assert.deepEqual(done, ['near', 'far']);
    assert.deepEqual(steps, ['far', 'far', 'near', 'near', 'near', 'far']);
  });

  it('leaves alone what nobody wants, until somebody does', () => {
    const { take, order, work, done } = desk();
    take({ key: 'left' });
    order([]);
    work(6);
    assert.deepEqual(done, []);
    order(['left']);
    work(6);
    assert.deepEqual(done, ['left']);
  });
});
