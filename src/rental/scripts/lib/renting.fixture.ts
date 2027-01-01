import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import nodePath from 'node:path';
import type { TestContext } from 'node:test';
import { setImmediate } from 'node:timers/promises';

// test-reads: none -- a temporary directory

export const NOW = 1_000_000;
export const KEYS = {
  VAST_API_KEY: 'vast-key',
  VAST_CLEANUP_KEY: 'cleanup-key',
};

/** A card a run may rent, as Vast's search lists it. */
export const offer = {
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

/** A machine up and ready to be let into, as Vast lists it. */
export const machine = (id: number, label: string) => ({
  id,
  label,
  actual_status: 'running',
  dph_total: 0.23,
  public_ipaddr: '1.1.1.1',
  ports: { '22/tcp': [{ HostPort: '2244' }] },
});

/** What Cloudflare answers about the account's subdomain. */
export const subdomain = { success: true, result: { subdomain: 'example' } };

/** The runner of workflow run `id`: its directory, its settings and its clock. */
export function runner(t: TestContext, id: number) {
  const temp = mkdtempSync(nodePath.join(tmpdir(), 'renting-test-'));
  t.after(() => {
    rmSync(temp, { recursive: true, force: true });
  });
  let now = NOW;
  const clock = {
    now: () => now,
    sleep: async (ms: number) => {
      await setImmediate();
      now += ms;
    },
  };
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: 'test',
    GITHUB_RUN_ID: String(id),
    RUNNER_TEMP: temp,
    CLOUDFLARE_API_TOKEN: 'worker',
    CLOUDFLARE_ACCOUNT_ID: 'example',
    ...KEYS,
  };
  return { temp, clock, env };
}
