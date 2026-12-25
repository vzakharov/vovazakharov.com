import type * as CF from '@cloudflare/workers-types';
import assert from 'node:assert/strict';
import { it } from 'node:test';

import { IslandRoom } from './island-room';

// The alarm alone, on a clock the test sets. `worker.test.ts` runs the rest of
// the room in Cloudflare's own runtime, where the alarm keeps real time.

const label = `island-88-${'a'.repeat(24)}`;
const NOW = 1_000_000;

/** A room renting until `deadline`, whose one socket keeps why it was closed. */
function renting(deadline: number) {
  const kept = new Map<string, unknown>([['rental', { label, deadline }]]);
  const seen = { alarm: undefined as number | undefined, closed: '' };
  const state = {
    storage: {
      kv: kept,
      setAlarm: (at: number) => {
        seen.alarm = at;
      },
      deleteAlarm: () => {
        seen.alarm = undefined;
      },
    },
    getWebSockets: () => [
      {
        close: (_code: number, reason: string) => {
          seen.closed = reason;
        },
      },
    ],
  };
  const room = new IslandRoom(
    // Only what the alarm calls of Cloudflare's object is here.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    state as unknown as CF.DurableObjectState,
    { FLIGHT_LABEL: label, VAST_CLEANUP_KEY: 'test-cleanup' },
  );
  return { room, kept, seen };
}

it('sleeps on until the rental is due', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  const { room, kept, seen } = renting(NOW + 1);
  await room.alarm();
  assert.deepEqual(seen, { alarm: NOW + 1, closed: '' });
  assert.ok(kept.has('rental'));
});

it('hangs up when it is due, and asks Vast every thirty seconds until the machine is gone', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  const logged: unknown[] = [];
  t.mock.method(console, 'error', (line: unknown) => {
    logged.push(line);
  });
  const answers = [
    () => {
      throw new TypeError('offline');
    },
    () => new Response(null, { status: 503 }),
    () => Response.json({ success: true, instances: [], next_token: 'more' }),
    () => Response.json({ success: true, instances: [] }),
  ];
  t.mock.method(globalThis, 'fetch', () => answers.shift()?.());
  const { room, kept, seen } = renting(NOW);
  const retrying = { alarm: NOW + 30_000, closed: 'Time is up' };
  await room.alarm();
  assert.deepEqual(seen, retrying);
  await room.alarm();
  assert.equal(logged.length, 2);
  await room.alarm();
  assert.deepEqual(seen, retrying);
  assert.ok(kept.has('rental'));
  await room.alarm();
  assert.equal(seen.alarm, undefined);
  assert.equal(kept.size, 0);
});
