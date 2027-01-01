import { createHmac } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import nodePath from 'node:path';

import { leasePath, leaseSchema, RENTAL_MS } from '@/rental/shared/lease';

import { armedUntil, leaseWorker } from './lease-worker.ts';
import { reaching } from './reach.ts';
import {
  isPassing,
  PublicError,
  type Runtime,
  statusOf,
  whileAt,
} from './runtime.ts';
import { publishingSchema, readSettings, stepSchema } from './settings.ts';
import {
  isDeclined,
  isRentedBy,
  limit,
  newLabel,
  type Offer,
  type Vast,
  vast,
} from './vast.ts';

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

/** How many orders of a run Vast may decline before it gives up on having a card. */
const DECLINED = 10;

/** `cards` is how many the account rents already. */
export type State = {
  credit: number;
  cards: number;
  offer: Offer | undefined;
};

/** Whether `credit` pays for `cards` rentals of full length. */
const isEnough = (credit: number, cards: number) =>
  credit >= cards * FULL_LENGTH;
const SHORT = 'The Vast account is short of credit';

/** Why nothing should be rented as things stand, or `undefined` where a card may be. */
export function reasonAgainst({
  credit,
  cards,
  offer,
}: State): string | undefined {
  // Vast takes the money as the time passes, so the cards already out have
  // most of theirs to spend yet. This one's comes on top, and one to spare.
  if (!isEnough(credit, cards + 2)) return SHORT;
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

/**
 * The offer to rent now. Fails where there is none, where a flight has a card,
 * or where the credit is short beside the other runs', saying why; spends
 * nothing.
 */
export async function decide(
  io: Runtime,
  env: NodeJS.ProcessEnv,
): Promise<Offer> {
  const { provider } = account(io, env);
  const rentals = await provider.rentals();
  if (rentals.some(({ label }) => isRentedBy('island', label)))
    throw new PublicError('An Island flight has a card');
  const state = {
    cards: rentals.length,
    credit: await provider.credit(),
    offer: await provider.search(),
  };
  const reason = reasonAgainst(state);
  if (reason !== undefined || !state.offer) throw new PublicError(reason ?? '');
  return state.offer;
}

/**
 * The token the leases' Worker answers to, the same from every run: they all
 * publish one Worker, and a token of each run's own would shut out a run that
 * has published and not yet armed. Whoever could work it out from Cloudflare's
 * could publish the Worker anyway.
 */
const launchToken = (cloudflareToken: string) =>
  createHmac('sha256', cloudflareToken).update('gpu-runs lease').digest('hex');

/**
 * Orders `offer` under `label`, or the next best each time Vast declines, mostly
 * for another run or customer who was quicker: runs started together all want
 * the cheapest.
 */
async function orderFirstFree(
  io: Runtime,
  provider: Vast,
  offer: Offer,
  label: string,
  gone: ReadonlySet<number> = new Set(),
): Promise<{ instance: number; offer: Offer }> {
  io.log(
    `Ordering one ${offer.gpu_name} at $${offer.dph_total.toFixed(3)}/h plus traffic`,
  );
  try {
    return { instance: await provider.order(offer, label), offer };
  } catch (error) {
    if (!isDeclined(error)) throw error;
    io.log(`Declined: ${String(statusOf(error))}`);
  }
  const lost = new Set([...gone, offer.id]);
  const next = lost.size < DECLINED ? await provider.search(lost) : undefined;
  if (!next) throw new PublicError('Vast declined every card on offer');
  return orderFirstFree(io, provider, next, label, lost);
}

/**
 * Rents a card and leaves its browser ready to start, in the file this answers
 * with, which `RENTED_BROWSER` is to name. The order of events bounds the bill:
 * the Worker's alarm that destroys the machine is armed before any order is
 * placed. However this ends, `cleanUp` has to follow it.
 *
 * Any number of runs may be in here at once, and several may have read the
 * credit before any of them ordered. So each reads it again once its machine is
 * up, when Vast lists the others' too, and gives its own up if it falls short.
 */
export async function rent(io: Runtime, env: NodeJS.ProcessEnv) {
  const { provider, run, temp, key } = account(io, env);
  const publishing = readSettings(publishingSchema, env);
  const { VAST_CLEANUP_KEY: cleanupKey, CLOUDFLARE_API_TOKEN } = publishing;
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
  const label = newLabel('gpu-run', run);
  const token = launchToken(CLOUDFLARE_API_TOKEN);
  const { lease, ready } = await leaseWorker(
    io,
    publishing,
    directory,
    // Arming a lease twice is harmless, so any failure that may pass is retried.
    { ...WORKER, token, route: leasePath(label), again: isPassing },
    leaseSchema,
    { LAUNCH_TOKEN: token, VAST_CLEANUP_KEY: cleanupKey },
  );
  await ready();
  const best = await decide(io, env);
  const deadline = armedUntil(io, await lease('POST'));
  io.log('Shutdown armed');
  const { instance, offer } = await orderFirstFree(io, provider, best, label);
  const ssh = await reaching(
    io,
    provider,
    directory,
    label,
  )(instance, deadline - RENTAL_MS + BOOT_MS, offer.host);
  const { length: cards } = await provider.rentals();
  if (!isEnough(await provider.credit(), cards)) throw new PublicError(SHORT);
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
    throw new PublicError(
      `The rented machine failed${whileAt(error, stages)}`,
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
