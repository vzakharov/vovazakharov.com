import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { finished, once, type Stepped } from './steps';

function* counted(done: number[]): Stepped<string> {
  for (let n = 0; n < 4; n += 1) {
    done.push(n);
    yield;
  }
  return 'all';
}

describe('work in steps', () => {
  it('does nothing before it is asked', () => {
    const done: number[] = [];
    once(counted(done))();
    assert.deepEqual(done, []);
  });

  it('goes on from where another left it, and is done once', () => {
    const done: number[] = [];
    const work = once(counted(done));
    const left = work();
    left.next();
    left.next();
    assert.equal(finished(work()), 'all');
    assert.equal(finished(left), 'all');
    assert.deepEqual(done, [0, 1, 2, 3]);
  });
});
