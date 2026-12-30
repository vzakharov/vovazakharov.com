import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import nodePath from 'node:path';

import { leaseSchema, RENTAL_MS } from '@/rental/shared/lease';

import { armedUntil, leaseWorker } from './lease-worker.ts';
import { reaching } from './reach.ts';
import { PublicError, type Runtime } from './runtime.ts';
import { publishingSchema, readSettings, stepSchema } from './settings.ts';
import { limit, type Offer, vast } from './vast.ts';

import { writeRentedBrowser } from '@/kernel/scripts/lib/rented-browser';

/** What a rental of full length may cost, in dollars, before its traffic. */
const FULL_LENGTH = (limit * RENTAL_MS) / 3_600_000;
/** The most a gigabyte may cost, in dollars: a run moves a gigabyte or so. */
const TRAFFIC = 0.03;
/** How long the machine has to let us in, and then to install its browser. */
const BOOT_MS = 8 * 60_000;
const INSTALL_MS = 5 * 60_000;
/** Where `browser.sh` lives on the machine. */
const THERE = '/root/gpu-run';
const WORKER = {
  name: 'gpu-runs',
  config: nodePath.resolve(
    import.meta.dirname,
    '../../../../backends/rental/wrangler.jsonc',
  ),
};

/** What `browser.sh install` was doing when it failed, by its exit status. */
const stages = new Map([
  [40, 'installing Chrome'],
  [41, 'checking NVIDIA Vulkan support'],
  [42, 'starting Chrome'],
]);

export type State = { credit: number; offer: Offer | undefined };

/** Why nothing should be rented as things stand, or `undefined` where a card may be. */
export function reasonAgainst({ credit, offer }: State): string | undefined {
  // Twice over, so that a run beside this one never finds the account empty.
  if (credit < 2 * FULL_LENGTH) return 'The Vast account is short of credit';
  if (!offer)
    return `No eligible card is on offer under $${limit.toFixed(2)}/hour`;
  return undefined;
}

function account(io: Runtime, env: NodeJS.ProcessEnv) {
  const {
    GITHUB_RUN_ID: run,
    RUNNER_TEMP: temp,
    VAST_API_KEY: key,
  } = readSettings(stepSchema, env);
  const provider = vast(io, {
    key,
    renter: 'gpu-run',
    stateFile: nodePath.join(temp, 'gpu-run.json'),
    preference: 'container',
    traffic: TRAFFIC,
  });
  return { provider, run, temp, key };
}

/** The offer to rent now. Fails where there is none, saying why; spends nothing. */
export async function decide(
  io: Runtime,
  env: NodeJS.ProcessEnv,
): Promise<Offer> {
  const { provider } = account(io, env);
  await provider.ensureIdle();
  const state = {
    credit: await provider.credit(),
    offer: await provider.search(),
  };
  const reason = reasonAgainst(state);
  if (reason !== undefined || !state.offer) throw new PublicError(reason ?? '');
  return state.offer;
}

/**
 * Rents a card and leaves its browser ready to start, in the file this answers
 * with, which `RENTED_BROWSER` is to name. The order of events bounds the bill:
 * the Worker's alarm that destroys the machine is armed before the one order is
 * placed. However this ends, `cleanUp` has to follow it.
 */
export async function rent(io: Runtime, env: NodeJS.ProcessEnv) {
  const { provider, run, temp, key } = account(io, env);
  const publishing = readSettings(publishingSchema, env);
  const { VAST_CLEANUP_KEY: cleanupKey } = publishing;
  if (cleanupKey === key)
    throw new PublicError('The shutdown Worker needs a key of its own');
  await provider.instances(cleanupKey);

  const directory = nodePath.join(temp, 'gpu-run');
  mkdirSync(directory, { mode: 0o700 });
  const identity = nodePath.join(directory, 'identity');
  io.exec(
    'ssh-keygen',
    ['-q', '-t', 'ed25519', '-N', '', '-f', identity],
    10_000,
  );
  const label = `gpu-run-${run}-${randomBytes(12).toString('hex')}`;
  const token = randomBytes(32).toString('hex');
  const { lease, ready } = await leaseWorker(
    io,
    publishing,
    directory,
    { ...WORKER, token },
    leaseSchema,
    {
      LAUNCH_TOKEN: token,
      RENTAL_LABEL: label,
      VAST_CLEANUP_KEY: cleanupKey,
    },
  );
  await ready();
  const offer = await decide(io, env);
  const deadline = armedUntil(io, await lease('POST'));
  io.log(
    `Shutdown armed. Ordering one ${offer.gpu_name} at $${offer.dph_total.toFixed(3)}/h plus traffic`,
  );
  const instance = await provider.order(offer, label);
  const ssh = await reaching(
    io,
    provider,
    directory,
    label,
  )(instance, deadline - RENTAL_MS + BOOT_MS, offer.host);
  io.log('The machine is up. Installing its browser');
  const scripts = io.exec(
    'tar',
    [
      '-czf',
      '-',
      '-C',
      nodePath.resolve(import.meta.dirname, '..'),
      'browser.sh',
      'gpu.sh',
    ],
    10_000,
  );
  const install = `set -eu; umask 077; mkdir -p ${THERE}; cd ${THERE}; tar xzf -; exec bash browser.sh install`;
  try {
    const card = io.exec('ssh', [...ssh, install], INSTALL_MS, scripts);
    io.log(`The card: ${card.toString().trim()}`);
  } catch (error) {
    const status = error instanceof Error && 'status' in error && error.status;
    const stage = typeof status === 'number' ? stages.get(status) : undefined;
    throw new PublicError(
      `The rented machine failed${stage === undefined ? '' : ` while ${stage}`}`,
      { cause: error instanceof Error ? error : new Error(String(error)) },
    );
  }
  const file = nodePath.join(directory, 'browser.json');
  writeRentedBrowser(file, [
    '-o',
    'ExitOnForwardFailure=yes',
    // The browser there reaches this machine's own servers and nothing else.
    '-o',
    'PermitRemoteOpen=localhost:* 127.0.0.1:*',
    '-o',
    'ServerAliveInterval=10',
    '-o',
    'ServerAliveCountMax=6',
    ...ssh,
    `bash ${THERE}/browser.sh run`,
  ]);
  return file;
}

/** Destroys what `rent` rented in this run, and fails unless Vast confirms it is gone. */
export const cleanUp = async (io: Runtime, env: NodeJS.ProcessEnv) => {
  const { provider, run } = account(io, env);
  await provider.cleanup(run);
};
