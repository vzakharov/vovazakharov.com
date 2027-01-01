import assert from 'node:assert/strict';
import { it, type TestContext } from 'node:test';
import { setImmediate } from 'node:timers/promises';

import { RentalLease } from './rental-lease';

const label = `gpu-run-88-${'a'.repeat(24)}`;

/** An armed lease whose alarm just went off, with Vast giving `answers` in turn. */
function due(t: TestContext, answers: ReadonlyArray<Response | Error>) {
  const kept = new Map<string, unknown>([['rental', { label, deadline: 1 }]]);
  const alarms: Array<number | null> = [];
  const calls: string[] = [];
  const left = [...answers];
  t.mock.method(console, 'error', () => null);
  t.mock.method(globalThis, 'fetch', async (url: string, how: RequestInit) => {
    calls.push(`${String(how.method)} ${new URL(url).pathname}`);
    await setImmediate();
    const answer = left.shift();
    if (!(answer instanceof Response)) throw answer ?? new Error('unasked');
    return answer;
  });
  const storage = {
    kv: {
      get: (key: string) => kept.get(key),
      put: (key: string, value: unknown) => {
        kept.set(key, value);
      },
    },
    setAlarm: async (at: number) => {
      await setImmediate();
      alarms.push(at);
    },
    deleteAlarm: async () => {
      await setImmediate();
      alarms.push(null);
    },
    deleteAll: async () => {
      await setImmediate();
      kept.clear();
    },
  };
  // A later run's deploy has put its own label in the environment by now.
  const env = { RENTAL_LABEL: 'gpu-run-89-other', VAST_CLEANUP_KEY: 'key' };
  return { lease: new RentalLease({ storage }, env), kept, alarms, calls };
}
const listing = (...instances: object[]) =>
  Response.json({ success: true, instances });

it('destroys its own machine, and asks again until Vast lists it no more', async (t) => {
  const { lease, kept, alarms, calls } = due(t, [
    new Error('no route'),
    listing({ id: 7, label: `${label}a` }, { id: 8, label }),
    Response.json({ success: true }),
    listing({ id: 7, label: `${label}a` }),
  ]);
  await lease.alarm();
  await lease.alarm();
  assert.equal(kept.size, 1);
  assert.ok(alarms.every((at) => at !== null && at > Date.now()));
  await lease.alarm();
  assert.equal(kept.size, 0);
  assert.equal(alarms.at(-1), null);
  assert.deepEqual(calls, [
    'GET /api/v1/instances/',
    'GET /api/v1/instances/',
    'DELETE /api/v0/instances/8/',
    'GET /api/v1/instances/',
  ]);
});
