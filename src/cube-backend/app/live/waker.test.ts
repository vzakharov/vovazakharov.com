import assert from 'node:assert/strict';
import { describe, it, type TestContext } from 'node:test';

import { waker } from './waker';

/** A waker from an instant of 0, with the alarms it sets and the errors it reports. */
function stood(t: TestContext, held: number | null = null) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
  const alarms: Array<number | null> = [];
  const errors: unknown[] = [];
  const clock = {
    setAlarm: async (at: number) => {
      alarms.push(at);
      await Promise.resolve();
    },
    deleteAlarm: async () => {
      alarms.push(null);
      await Promise.resolve();
    },
  };
  const made = waker(clock, held, (error) => {
    errors.push(error);
  });
  return { ...made, alarms, errors };
}

describe('waker', () => {
  it('calls soon by a timer, one alarm standing behind a run of them', (t) => {
    const { wake, alarms } = stood(t);
    let calls = 0;
    const call = (): void => {
      calls += 1;
      if (calls < 5) wake(Date.now() + 1000, call);
    };
    wake(1000, call);
    for (let second = 0; second < 5; second += 1) t.mock.timers.tick(1000);
    assert.equal(calls, 5);
    assert.deepEqual(alarms, [60_000]);
  });

  it('leaves what is far off to the alarm, set once', (t) => {
    const { wake, alarms } = stood(t);
    const call = () => assert.fail('no timer runs');
    wake(3_600_000, call);
    wake(3_600_000, call);
    t.mock.timers.tick(20_000);
    assert.deepEqual(alarms, [3_600_000]);
  });

  it('drops the timer and the alarm when there is nothing to wake for', (t) => {
    const { wake, alarms } = stood(t, 30_000);
    const call = () => assert.fail('the call was taken back');
    wake(1000, call);
    wake(null, call);
    t.mock.timers.tick(5000);
    assert.deepEqual(alarms, [null]);
  });

  it('sets the alarm anew once it rang', (t) => {
    const { wake, rang, alarms } = stood(t, 3_600_000);
    rang();
    wake(3_600_000, () => assert.fail('no timer runs'));
    assert.deepEqual(alarms, [3_600_000]);
  });

  it('reports what a call throws', (t) => {
    const { wake, errors } = stood(t);
    const thrown = new Error('a being fell over');
    wake(0, () => {
      throw thrown;
    });
    t.mock.timers.tick(1);
    assert.deepEqual(errors, [thrown]);
  });
});
