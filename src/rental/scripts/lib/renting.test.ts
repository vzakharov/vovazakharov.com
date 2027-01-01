import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import nodePath from 'node:path';
import { it, type TestContext } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { z } from 'zod';

import { RENTAL_MS } from '@/rental/shared/lease';

import { cleanUp, decide, reasonAgainst, rent } from './renting.ts';
import type { Runtime } from './runtime.ts';
import { choose } from './vast.ts';

// test-reads: none -- a temporary directory, and stand-ins for every command

const NOW = 1_000_000;
const KEYS = { VAST_API_KEY: 'vast-key', VAST_CLEANUP_KEY: 'cleanup-key' };
const offer = {
  verification: 'verified',
  rentable: true,
  rented: false,
  num_gpus: 1,
  gpu_name: 'RTX 3090',
  geolocation: 'Finland, FI',
  direct_port_count: 12,
  disk_space: 80,
  reliability: 0.99,
  duration: 3600,
  id: 17,
  dph_total: 0.23,
  cpu_cores_effective: 8,
  inet_up_cost: 0.01,
  inet_down_cost: 0.01,
};

const refused = () => new Response('no', { status: 403 });
/** An account with everything a run needs, answering by path. */
const account: Record<string, unknown> = {
  'GET /api/v1/instances/': { success: true, instances: [] },
  'GET /api/v0/users/current/': { credit: 4 },
  'POST /api/v0/bundles/': { offers: [offer] },
  'GET /client/v4/accounts/example/workers/subdomain': {
    success: true,
    result: { subdomain: 'example' },
  },
  'GET /lease': {},
  'POST /lease': { deadline: NOW + RENTAL_MS },
  'PUT /api/v0/asks/17/': { success: true, new_contract: 21 },
};

type FixtureParams = { method: string; body?: string };

/**
 * A run with everything it touches replaced. `answers` lays over `account`; a
 * list is answered from in turn, its last item for good.
 */
function fixture(t: TestContext, answers: Record<string, unknown> = {}) {
  const temp = mkdtempSync(nodePath.join(tmpdir(), 'renting-test-'));
  t.after(() => {
    rmSync(temp, { recursive: true, force: true });
  });
  const calls: string[] = [];
  const commands: string[][] = [];
  const log: string[] = [];
  const left = new Map(
    Object.entries({ ...account, ...answers }).map(([call, answer]) => [
      call,
      Array.isArray(answer) ? [...(answer as unknown[])] : [answer],
    ]),
  );
  let now = NOW;
  let label: string | undefined;
  const io: Runtime = {
    now: () => now,
    sleep: async (ms) => {
      await setImmediate();
      now += ms;
    },
    log: (message) => {
      log.push(message);
    },
    exec: (file, args, _timeout, input) => {
      commands.push([file, ...args]);
      return Buffer.from(file === 'ssh' && input ? 'NVIDIA RTX 3090' : '');
    },
  };
  t.mock.method(
    globalThis,
    'fetch',
    async (url: string, { method, body }: FixtureParams) => {
      await setImmediate();
      const { pathname } = new URL(url);
      const call = `${method} ${pathname.replace(/^\/lease\/.+/, '/lease')}`;
      calls.push(call);
      if (method === 'PUT')
        ({ label } = z
          .object({ label: z.string() })
          .parse(JSON.parse(body ?? '')));
      const queue = left.get(call) ?? [];
      const answer = queue.length > 1 ? queue.shift() : queue[0];
      if (answer instanceof Response) return answer.clone();
      if (call === 'GET /api/v1/instances/' && label !== undefined)
        return Response.json({
          success: true,
          instances: [
            {
              id: 21,
              label,
              actual_status: 'running',
              dph_total: 0.23,
              public_ipaddr: '1.1.1.1',
              ports: { '22/tcp': [{ HostPort: '2244' }] },
            },
          ],
        });
      return Response.json(answer);
    },
  );
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: 'test',
    GITHUB_RUN_ID: '88',
    RUNNER_TEMP: temp,
    CLOUDFLARE_API_TOKEN: 'worker',
    CLOUDFLARE_ACCOUNT_ID: 'example',
    ...KEYS,
  };
  const orders = () => calls.filter((call) => call.startsWith('PUT')).length;
  return { io, env, calls, commands, log, temp, orders };
}

it('says why nothing may be rented, the credit first', () => {
  const because = (credit: number, isOffered: boolean, cards = 0) =>
    reasonAgainst({
      credit,
      cards,
      offer: isOffered ? choose([offer], 'container') : undefined,
    });
  assert.equal(because(0.5, true), undefined);
  assert.equal(because(1.5, true, 4), undefined);
  assert.match(because(1.49, true, 4) ?? '', /short of credit/);
  assert.match(because(0.49, true) ?? '', /short of credit/);
  assert.match(because(0.49, false) ?? '', /short of credit/);
  assert.match(because(4, false) ?? '', /No eligible card/);
});

for (const [what, answers, reason] of [
  ['the credit is short', { credit: 0.2 }, /short of credit/],
  ['the key may not read the credit', refused(), /credit answered 403/],
  ['no credit is told', { email: 'private' }, /credit answered something/],
] as const)
  it(`declines when ${what}`, async (t) => {
    const f = fixture(t, { 'GET /api/v0/users/current/': answers });
    await assert.rejects(decide(f.io, f.env), {
      name: 'PublicError',
      message: reason,
    });
  });

for (const [what, offers] of [
  ['no offer is left', []],
  ['its traffic is dear', [{ ...offer, inet_up_cost: 0.2 }]],
  ['its traffic has no price', [{ ...offer, inet_down_cost: undefined }]],
] as const)
  it(`declines when ${what}`, async (t) => {
    const f = fixture(t, { 'POST /api/v0/bundles/': { offers } });
    await assert.rejects(decide(f.io, f.env), /No eligible card/);
  });

const renting = (renter: string) => ({
  'GET /api/v1/instances/': {
    success: true,
    instances: [{ id: 3, label: `${renter}-1-a` }],
  },
});

it('declines beside a flight, and not beside another run', async (t) => {
  const beside = fixture(t, renting('island'));
  await assert.rejects(rent(beside.io, beside.env), /Island flight has a card/);
  assert.equal(beside.orders(), 0);
  const { io, env } = fixture(t, renting('gpu-run'));
  assert.equal((await decide(io, env)).id, offer.id);
});

it('arms the shutdown, orders once, and leaves a browser holding no key', async (t) => {
  const f = fixture(t);
  const file = await rent(f.io, f.env);
  assert.ok(
    f.calls.indexOf('POST /lease') < f.calls.indexOf('PUT /api/v0/asks/17/'),
  );
  assert.equal(f.orders(), 1);
  const ssh = readFileSync(file, 'utf8');
  assert.match(ssh, /browser\.sh run/);
  assert.match(ssh, /PermitRemoteOpen=localhost/);
  const told = [ssh, ...f.log, ...f.commands.flat()].join('\n');
  for (const key of Object.values(KEYS)) assert.ok(!told.includes(key));
});

it('asks again while the last deploy still answers, and still orders once', async (t) => {
  const f = fixture(t, {
    'GET /lease': [refused(), {}],
    'POST /lease': [
      refused(),
      new Response('nothing here yet', { status: 404 }),
      { deadline: NOW + RENTAL_MS },
    ],
  });
  await rent(f.io, f.env);
  assert.equal(f.calls.filter((call) => call === 'POST /lease').length, 3);
  assert.equal(f.orders(), 1);
});

it('asks again what Vast turned away for asking too often', async (t) => {
  const often = new Response('too frequent', { status: 429 });
  const f = fixture(t, {
    'GET /api/v0/users/current/': [often, { credit: 4 }],
    'PUT /api/v0/asks/17/': [often, { success: true, new_contract: 21 }],
  });
  await rent(f.io, f.env);
  assert.equal(f.orders(), 2);
});

it('orders nothing more once an order may have gone through', async (t) => {
  const f = fixture(t, {
    'PUT /api/v0/asks/17/': new Response('bad gateway', { status: 502 }),
  });
  await assert.rejects(rent(f.io, f.env), /order answered 502/);
  assert.equal(f.orders(), 1);
  assert.ok(existsSync(nodePath.join(f.temp, 'gpu-run.json')));
});

it('never orders where the shutdown cannot be armed', async (t) => {
  const f = fixture(t, {
    'POST /lease': new Response('busy', { status: 409 }),
  });
  await assert.rejects(rent(f.io, f.env), /lease answered 409/);
  assert.equal(f.calls.filter((call) => call === 'POST /lease').length, 1);
  assert.equal(f.orders(), 0);
  assert.equal(existsSync(nodePath.join(f.temp, 'gpu-run.json')), false);
});

it('refuses to give the Worker the key that rents', async (t) => {
  const f = fixture(t);
  f.env['VAST_CLEANUP_KEY'] = f.env['VAST_API_KEY'];
  await assert.rejects(rent(f.io, f.env), /key of its own/);
  assert.deepEqual(f.calls, []);
});

it('cleans up nothing where nothing was ordered', async (t) => {
  const f = fixture(t);
  await cleanUp(f.io, f.env);
  assert.deepEqual(f.calls, []);
});
