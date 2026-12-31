import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import nodePath from 'node:path';
import type { TestContext } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { z } from 'zod';

import { launch } from './lib/flight.ts';

import type { Runtime } from '@/rental/scripts/lib/runtime';

export const target = {
  public_ipaddr: '1.1.1.1',
  ports: { '22/tcp': [{ HostPort: '2244' }] },
};
const recipient = 'guest@example.com';

/** What the APIs answer, for `responses`: `deploy` is all of them up to the search. */
export const gone = { success: true, instances: [] };
export const deploy = [
  gone,
  gone,
  { success: true, result: { subdomain: 'example' } },
  { invite: null },
];
export const armed = { deadline: 2_800_000, invite: null };
export const sent = { success: true, result: { queued: [recipient] } };

type Asked = { method: string; body?: string };

/**
 * A launcher with everything it touches replaced: `responses` are what the APIs
 * answer in turn, an `Error` for no answer and `'boot'` for a machine running
 * under the label ordered.
 */
export function fixture(t: TestContext) {
  const temp = mkdtempSync(nodePath.join(tmpdir(), 'flight-test-'));
  t.after(() => {
    rmSync(temp, { recursive: true, force: true });
  });
  const state = nodePath.join(temp, 'island-flight.json');
  const log: string[] = [];
  const commands: string[][] = [];
  const calls: string[] = [];
  const requests: unknown[] = [];
  const failures = { firstConnection: false, refused: false, startup: 0 };
  const sleeps: number[] = [];
  const messages: string[] = [];
  const responses: unknown[] = [];
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: 'test',
    GITHUB_RUN_ID: '88',
    RUNNER_TEMP: temp,
    FLIGHT_MODE: 'launch',
    FLIGHT_HOST: 'vm',
    ISLAND_EMAIL_TO: recipient,
    ISLAND_EMAIL_FROM: 'host@example.com',
    ISLAND_SSH_KEY: 'dummy',
    CLOUDFLARE_API_TOKEN: 'worker',
    CLOUDFLARE_ACCOUNT_ID: 'example',
    VAST_API_KEY: 'vast',
    VAST_CLEANUP_KEY: 'shutdown',
  };
  let now = 1_000_000;
  const io: Runtime = {
    now: () => now,
    sleep: async (ms) => {
      sleeps.push(ms);
      await setImmediate();
      now += ms;
    },
    log: (message) => {
      log.push(message);
    },
    exec(file, args, _timeout, input, environment) {
      commands.push([file, ...args]);
      if (file === 'pnpm') {
        assert.equal(environment?.['ISLAND_SSH_KEY'], undefined);
        assert.equal(environment?.['ISLAND_EMAIL_TO'], undefined);
      }
      if (file === 'ssh-keygen') return Buffer.from('ssh-ed25519 test-public');
      if (file === 'ssh' && !input && failures.firstConnection) {
        failures.firstConnection = false;
        throw Object.assign(new Error('SSH connection failed'), {
          stderr: Buffer.from(
            failures.refused
              ? 'Connection refused'
              : 'Permission denied (publickey)',
          ),
        });
      }
      if (file === 'ssh' && input) {
        assert.equal(input.toString(), 'archive');
        if (failures.startup !== 0)
          throw Object.assign(new Error('private remote output'), {
            status: failures.startup,
          });
        return Buffer.from('Video ready: libx264');
      }
      return Buffer.from('archive');
    },
  };
  const answer = async (
    url: string,
    { method, body: raw }: Asked,
  ): Promise<unknown> => {
    const path = new URL(url).pathname;
    const body: unknown = raw === undefined ? undefined : JSON.parse(raw);
    requests.push(body);
    calls.push(`${method} ${path}`);
    if (path.endsWith('/bundles/')) {
      const { geolocation } = z
        .object({ geolocation: z.object({ in: z.array(z.string()) }) })
        .parse(body);
      assert.ok(geolocation.in.includes('GB'));
    }
    if (path.endsWith('/send')) messages.push(JSON.stringify(body));
    if (method === 'PUT')
      assert.equal(
        readFileSync(state, 'utf8'),
        JSON.stringify(z.object({ label: z.string() }).parse(body)),
      );
    const reply = responses.shift();
    if (reply instanceof Error) throw reply;
    if (reply === 'boot') {
      const saved = z
        .object({ label: z.string() })
        .parse(JSON.parse(await readFile(state, 'utf8')));
      return {
        success: true,
        instances: [
          {
            ...target,
            ...saved,
            id: 21,
            actual_status: 'running',
            dph_total: 0.23,
          },
        ],
      };
    }
    assert.notEqual(reply, undefined);
    return reply;
  };
  t.mock.method(globalThis, 'fetch', async (url: string, asked: Asked) => {
    const reply = await answer(url, asked);
    return reply instanceof Response ? reply : Response.json(reply);
  });
  return {
    env,
    log,
    commands,
    calls,
    requests,
    failures,
    sleeps,
    messages,
    responses,
    state,
    run: async () => launch(env, io),
  };
}
