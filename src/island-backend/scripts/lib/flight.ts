import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import nodePath from 'node:path';
import { z } from 'zod';

import { desktop } from './desktop.ts';
import { FlightError, type Runtime, runtime } from './runtime.ts';
import { type Offer, seconds, type Vast, vast } from './vast.ts';

// Report only names from the local schema. Zod errors can contain secret values.
function readSettings<T extends z.ZodObject>(
  schema: T,
  env: NodeJS.ProcessEnv,
) {
  const result = schema.safeParse(env);
  if (!result.success) {
    const invalid = Object.keys(schema.shape).filter((name) =>
      result.error.issues.some((issue) => issue.path[0] === name),
    );
    throw new FlightError(
      `Missing or invalid flight settings: ${invalid.join(', ')}`,
    );
  }
  return result.data;
}

const required = z.string().trim().min(1);
const base = z.object({
  FLIGHT_MODE: z.literal('cleanup'),
  GITHUB_RUN_ID: z.string().regex(/^\d+$/),
  RUNNER_TEMP: required,
  VAST_API_KEY: required,
});
const mailbox = z.string().regex(/^[\w+.-]+@[\w.-]+\.[A-Za-z]+$/);
const optionalKey = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value === '' ? undefined : value));
const settings = z.object({
  CLOUDFLARE_API_TOKEN: required,
  CLOUDFLARE_ACCOUNT_ID: required,
  ISLAND_EMAIL_FROM: mailbox,
  ISLAND_EMAIL_TO: mailbox,
  ISLAND_SSH_KEY: required,
  ISLAND_EMAIL_TOKEN: optionalKey,
  VAST_CLEANUP_KEY: required,
});
const preparation = base.extend({
  FLIGHT_MODE: z.enum(['check', 'launch']),
  FLIGHT_HOST: z.enum(['auto', 'vm', 'container']).default('auto'),
  ...settings.shape,
});
const workerName = 'island-flights';
const wranglerConfig = nodePath.resolve(
  import.meta.dirname,
  '../../../../backends/island/wrangler.jsonc',
);
const status = z.object({
  deadline: z.number().optional(),
  invite: z.uuid().nullable(),
});

function cloudflare(io: Runtime, env: z.infer<typeof settings>) {
  const account = env.CLOUDFLARE_ACCOUNT_ID;
  const token = env.CLOUDFLARE_API_TOKEN;
  async function request(path: string, key: string, body?: unknown) {
    const url = `https://api.cloudflare.com/client/v4/accounts/${account}/${path}`;
    const response = await io.api(
      url,
      key,
      body === undefined ? 'GET' : 'POST',
      body,
    );
    const result = z
      .object({ success: z.literal(true), result: z.unknown() })
      .safeParse(response);
    if (!result.success)
      throw new FlightError('Cloudflare rejected the request');
    return result.data.result;
  }
  async function email(subject: string, text: string) {
    const to = env.ISLAND_EMAIL_TO;
    const response = await request(
      'email/sending/send',
      env.ISLAND_EMAIL_TOKEN ?? token,
      { to, from: env.ISLAND_EMAIL_FROM, subject, text },
    );
    const addresses = z.array(z.string()).default([]);
    const { delivered, queued } = z
      .object({ delivered: addresses, queued: addresses })
      .parse(response);
    if (![...delivered, ...queued].includes(to))
      throw new FlightError('Email was not accepted');
  }
  async function deploy(directory: string, secrets: Record<string, string>) {
    const result = await request('workers/subdomain', token);
    const { subdomain } = z
      .object({ subdomain: z.string().regex(/^[\da-z-]+$/) })
      .parse(result);
    const path = nodePath.join(directory, 'worker.json');
    writeFileSync(path, JSON.stringify(secrets), { mode: 0o600 });
    io.exec(
      'pnpm',
      [
        'exec',
        'wrangler',
        'deploy',
        '--name',
        workerName,
        '--config',
        wranglerConfig,
        '--secrets-file',
        path,
      ],
      150_000,
      undefined,
      {
        NODE_ENV: 'production',
        PATH: process.env['PATH'],
        HOME: process.env['HOME'],
        CI: 'true',
        WRANGLER_SEND_METRICS: 'false',
        CLOUDFLARE_API_TOKEN: token,
        CLOUDFLARE_ACCOUNT_ID: account,
      },
    );
    unlinkSync(path);
    return `https://${workerName}.${subdomain}.workers.dev`;
  }
  return { deploy, email };
}

async function ensureIdle(provider: Vast) {
  if (
    (await provider.instances()).some(
      (vm) => vm.label?.startsWith('island-') === true,
    )
  )
    throw new FlightError('An Island rental already exists');
}

async function waitForOffer(io: Runtime, provider: Vast) {
  const minute = 60_000;
  const attempts = 30;
  const until = io.now() + attempts * minute;
  const expired = new FlightError(
    'No eligible nearby or UK GPU under $0.50/hour in the search window. No rental requested.',
  );
  async function poll(attempt: number): Promise<Offer> {
    const started = io.now();
    if (started >= until) throw expired;
    const offer = await provider.search();
    if (offer) {
      // A second launcher may have started while this one waited.
      if (attempt > 1) await ensureIdle(provider);
      if (io.now() >= until) throw expired;
      return offer;
    }
    const next = started + minute;
    if (attempt >= attempts || next >= until) throw expired;
    io.log('No suitable GPU yet. Searching again in one minute.');
    await io.sleep(Math.max(0, next - io.now()));
    return poll(attempt + 1);
  }
  return poll(1);
}

async function prepare(io: Runtime, env: NodeJS.ProcessEnv, directory: string) {
  const config =
    env['FLIGHT_MODE'] === 'cleanup'
      ? { ...readSettings(base, env), FLIGHT_HOST: undefined }
      : readSettings(preparation, env);
  const {
    FLIGHT_MODE: mode,
    FLIGHT_HOST: preference,
    GITHUB_RUN_ID: run,
    VAST_API_KEY: key,
    RUNNER_TEMP: temp,
  } = config;
  const provider = vast(
    io,
    key,
    nodePath.join(temp, 'island-flight.json'),
    preference,
  );
  if (mode === 'cleanup') return provider.cleanup(run);

  const { VAST_CLEANUP_KEY: cleanupKey, ISLAND_SSH_KEY: sshKey } = config;
  const identity = nodePath.join(directory, 'identity');
  writeFileSync(identity, `${sshKey}\n`, { mode: 0o600 });
  try {
    io.exec('ssh-keygen', ['-y', '-P', '', '-f', identity], 10_000);
  } catch (error) {
    throw new FlightError(
      'ISLAND_SSH_KEY must be an unencrypted SSH private key',
      { cause: error instanceof Error ? error : new Error(String(error)) },
    );
  }
  io.log('Checking Vast account and looking for nearby offers');
  await ensureIdle(provider);
  if (cleanupKey === key)
    throw new FlightError(
      'Use a separate VAST_CLEANUP_KEY for the shutdown Worker',
    );
  await provider.instances(cleanupKey);

  const label = `island-${run}-${randomBytes(12).toString('hex')}`;
  const hostKey = randomBytes(32).toString('hex');
  const token = randomBytes(32).toString('hex');
  io.log('Publishing the dedicated guest Worker');
  const { deploy, email } = cloudflare(io, config);
  const origin = await deploy(directory, {
    HOST_KEY: hostKey,
    LAUNCH_TOKEN: token,
    FLIGHT_LABEL: label,
    VAST_CLEANUP_KEY: cleanupKey,
  });
  const lease = async (method = 'GET') =>
    io.api(
      `${origin}/lease`,
      token,
      method,
      method === 'POST' ? {} : undefined,
    );
  async function ready(tries: number): Promise<void> {
    if (!tries)
      throw new FlightError('Worker unavailable or previous lease pending');
    const response = await lease().catch(() => null);
    if (response === null) {
      await io.sleep(3000);
      return ready(tries - 1);
    }
    if (status.parse(response).deadline !== undefined)
      throw new FlightError('The previous flight is still closing');
  }
  await ready(12);
  if (mode === 'check') {
    await email(
      'Island flight check',
      'The private notification channel works. No GPU was rented.',
    );
    io.log('Test email accepted. No rental requested.');
    if (!(await provider.search()))
      io.log(
        '::warning::No eligible nearby or UK GPU under $0.50/hour right now. Launch will retry for up to 30 minutes.',
      );
    return;
  }

  const offer = await waitForOffer(io, provider);
  const { deadline } = z
    .object({ deadline: z.number() })
    .parse(await lease('POST'));
  const left = (deadline - io.now()) / 1000;
  if (left <= seconds - 60 || left > seconds + 5)
    throw new FlightError('Invalid shutdown time');
  io.log(
    `Shutdown armed. Ordering a single ${offer.host} at $${offer.dph_total.toFixed(3)}/h plus traffic`,
  );

  async function notify(): Promise<void> {
    if (io.now() >= deadline - 300_000)
      throw new FlightError('Renderer readiness timed out');
    const { invite } = status.parse(await lease());
    if (invite === null) {
      await io.sleep(4000);
      return notify();
    }
    const remaining = Math.floor((deadline - io.now()) / 60_000);
    if (remaining < 5)
      throw new FlightError('Too little time left to issue a flight');
    const cutoff = `${new Date(deadline).toISOString().slice(11, 16)} UTC`;
    await email(
      `Island is ready · fly until ${cutoff}`,
      `${origin}/#${invite}\n\nAbout ${remaining} minutes left when this email was sent. The GPU shuts down at ${cutoff}.\n\n` +
        'Use this link yourself or forward it to one friend. Opening it is safe. The first person to press Play takes the seat. Keep that tab open.\n\n' +
        'WASD to move, Q/E for altitude, arrows to look, [ ] for time, F for FPS. Click World to try #0 Earth.',
    );
  }

  // Keep the full alarm window on ambiguous PUTs. An instance may appear after a lost response.
  const instance = await provider.order(offer, label);
  try {
    await desktop(io, provider, directory, label)(
      instance,
      deadline,
      origin,
      hostKey,
      offer.host,
    );
    await notify();
    io.log('Real renderer connected. Email accepted. Waiting for shutdown.');
    await io.sleep(Math.max(0, deadline - io.now() - 3000));
  } finally {
    await lease('DELETE').catch(() => {
      io.log(
        'Early shutdown unconfirmed. The alarm and runner cleanup remain active.',
      );
    });
  }
}

export async function launch(env: NodeJS.ProcessEnv, io = runtime) {
  const directory = mkdtempSync(nodePath.join(tmpdir(), 'island-'));
  try {
    await prepare(io, env, directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
