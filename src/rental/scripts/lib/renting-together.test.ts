import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import nodePath from 'node:path';
import { it, type TestContext } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { z } from 'zod';

import { RENTAL_MS } from '@/rental/shared/lease';

import { cleanUp, rent } from './renting.ts';
import type { Runtime } from './runtime.ts';

// test-reads: none -- temporary directories, and stand-ins for every command

const NOW = 1_000_000;
const offer = (id: number) => ({
  id,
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
  dph_total: 0.1 + id / 1000,
  cpu_cores_effective: 8,
  inet_up_cost: 0.01,
  inet_down_cost: 0.01,
});
const workerSchema = z.object({ LAUNCH_TOKEN: z.string() });

type FixtureParams = {
  method: string;
  body?: string;
  headers: Record<string, string>;
};

/**
 * One Vast account and one Worker, for several runs to use at once. A card goes
 * to whoever orders it first and stays listed afterwards, and the Worker holds
 * the secrets of whichever run published last.
 */
function shared(t: TestContext, credit: number, cards: number) {
  const machines = new Map<number, string>();
  const leases = new Set<string>();
  const unarmed: string[] = [];
  let worker = { LAUNCH_TOKEN: '' };

  function answer(
    call: string,
    { body = '', headers }: FixtureParams,
  ): Response {
    const [, label] = /^\w+ \/lease\/(.+)$/.exec(call) ?? [];
    if (label !== undefined) {
      if (headers['Authorization'] !== `Bearer ${worker.LAUNCH_TOKEN}`)
        return new Response('Forbidden', { status: 403 });
      if (call.startsWith('POST')) leases.add(label);
      return Response.json(
        leases.has(label) ? { deadline: NOW + RENTAL_MS } : {},
      );
    }
    const [, verb, id] =
      /^(PUT|DELETE) \/api\/v0\/(?:asks|instances)\/(\d+)\/$/.exec(call) ?? [];
    if (verb === 'DELETE') {
      machines.delete(Number(id));
      return Response.json({ success: true });
    }
    if (verb === 'PUT') {
      if (machines.has(Number(id)))
        return new Response('no_such_ask', { status: 410 });
      const ordered = z.object({ label: z.string() }).parse(JSON.parse(body));
      if (!leases.has(ordered.label)) unarmed.push(ordered.label);
      machines.set(Number(id), ordered.label);
      return Response.json({ success: true, new_contract: Number(id) });
    }
    if (call.endsWith('/subdomain'))
      return Response.json({ success: true, result: { subdomain: 'example' } });
    if (call.endsWith('/users/current/')) return Response.json({ credit });
    if (call.endsWith('/bundles/'))
      return Response.json({
        offers: Array.from({ length: cards }, (_, index) => offer(index + 1)),
      });
    return Response.json({
      success: true,
      instances: [...machines].map(([machine, name]) => ({
        id: machine,
        label: name,
        actual_status: 'running',
        dph_total: 0.23,
        public_ipaddr: '1.1.1.1',
        ports: { '22/tcp': [{ HostPort: '2244' }] },
      })),
    });
  }
  t.mock.method(
    globalThis,
    'fetch',
    async (url: string, how: FixtureParams) => {
      await setImmediate();
      return answer(`${how.method} ${new URL(url).pathname}`, how);
    },
  );

  /** One run of the workflow, on a runner of its own. */
  function run(id: number) {
    const temp = mkdtempSync(nodePath.join(tmpdir(), 'together-test-'));
    t.after(() => {
      rmSync(temp, { recursive: true, force: true });
    });
    let now = NOW;
    const io: Runtime = {
      now: () => now,
      sleep: async (ms) => {
        await setImmediate();
        now += ms;
      },
      log: (message) => {
        assert.ok(!message.includes(worker.LAUNCH_TOKEN || 'no token yet'));
      },
      exec: (_file, args) => {
        const secrets = args[args.indexOf('--secrets-file') + 1];
        if (args.includes('deploy') && secrets !== undefined)
          worker = workerSchema.parse(
            JSON.parse(readFileSync(secrets, 'utf8')),
          );
        return Buffer.from('');
      },
    };
    const env: NodeJS.ProcessEnv = {
      NODE_ENV: 'test',
      GITHUB_RUN_ID: String(id),
      RUNNER_TEMP: temp,
      CLOUDFLARE_API_TOKEN: 'worker',
      CLOUDFLARE_ACCOUNT_ID: 'example',
      VAST_API_KEY: 'vast-key',
      VAST_CLEANUP_KEY: 'cleanup-key',
    };
    return {
      rent: async () => rent(io, env),
      cleanUp: async () => cleanUp(io, env),
    };
  }
  const runs = [81, 82, 83, 84, 85].map((id) => run(id));
  /** The workflow runs with a machine, in order. */
  const holders = () =>
    [...machines.values()]
      .map((label) => Number(label.split('-')[2]))
      .toSorted((a, b) => a - b);
  return { runs, leases, unarmed, holders };
}

it('gives five runs at once a card and an armed lease each', async (t) => {
  const { runs, leases, unarmed, holders } = shared(t, 4, 6);
  await Promise.all(runs.map(async (run) => run.rent()));
  assert.deepEqual(holders(), [81, 82, 83, 84, 85]);
  assert.equal(leases.size, 5);
  assert.deepEqual(unarmed, []);
  await runs[2]?.cleanUp();
  assert.deepEqual(holders(), [81, 82, 84, 85]);
  await Promise.all(runs.map(async (run) => run.cleanUp()));
  assert.deepEqual(holders(), []);
});

it('leaves without a card the runs there are none for', async (t) => {
  const { runs, holders } = shared(t, 4, 3);
  const ends = await Promise.allSettled(runs.map(async (run) => run.rent()));
  const failures = ends.flatMap((end) =>
    end.status === 'rejected' ? [String(end.reason)] : [],
  );
  assert.equal(failures.length, 2);
  for (const failure of failures) assert.match(failure, /went to someone else/);
  assert.equal(holders().length, 3);
});

it('gives up a card the credit turns out not to cover beside the others', async (t) => {
  const { runs, holders } = shared(t, 1, 6);
  const ends = await Promise.allSettled(
    runs.map(async (run) => {
      try {
        await run.rent();
      } catch (error) {
        await run.cleanUp();
        throw error;
      }
    }),
  );
  const failures = ends.flatMap((end) =>
    end.status === 'rejected' ? [String(end.reason)] : [],
  );
  assert.ok(failures.length > 0);
  for (const failure of failures) assert.match(failure, /short of credit/);
  assert.equal(holders().length, runs.length - failures.length);
  assert.ok(holders().length <= 4);
});
