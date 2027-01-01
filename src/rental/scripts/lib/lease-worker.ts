import { unlinkSync, writeFileSync } from 'node:fs';
import nodePath from 'node:path';
import { z } from 'zod';

import type { Named } from '@/kernel/shared/typings';

import {
  api,
  type Bearing,
  PublicError,
  retrying,
  type Runtime,
} from './runtime.ts';
import type { publishingSchema } from './settings.ts';
import { seconds } from './vast.ts';

type Account = z.infer<typeof publishingSchema>;

/** Where Cloudflare's API keeps this account. */
export const accountUrl = ({ CLOUDFLARE_ACCOUNT_ID }: Account) =>
  `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}`;

/** `token` is the one it will answer about the lease. */
type Published = Named &
  Bearing & {
    /** Its `wrangler.jsonc`. */
    config: string;
    /** Where it answers about the lease. */
    path: string;
    /** Which failures of a request about the lease, arming it included, are worth another. */
    again: (error: unknown) => boolean;
  };

/**
 * Publishes the Worker with `secrets`, and answers its origin. Several runs may
 * publish one Worker at the same moment, which Cloudflare can refuse, so a
 * failure is tried again.
 */
async function deploy(
  io: Runtime,
  account: Account,
  directory: string,
  { name, config }: Published,
  secrets: Record<string, string>,
) {
  const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID } = account;
  const {
    result: { subdomain },
  } = await api(
    {
      subject: 'The Cloudflare subdomain',
      url: `${accountUrl(account)}/workers/subdomain`,
      token,
    },
    z.object({
      success: z.literal(true),
      result: z.object({ subdomain: z.string().regex(/^[\da-z-]+$/) }),
    }),
  );
  const path = nodePath.join(directory, 'worker.json');
  writeFileSync(path, JSON.stringify(secrets), { mode: 0o600 });
  const publish = () =>
    io.exec(
      'pnpm',
      [
        'exec',
        'wrangler',
        'deploy',
        '--name',
        name,
        '--config',
        config,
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
        CLOUDFLARE_ACCOUNT_ID,
      },
    );
  try {
    await retrying(io, { act: publish, again: () => true, tries: 5 });
  } finally {
    unlinkSync(path);
  }
  return `https://${name}.${subdomain}.workers.dev`;
}

const WAIT_MS = 3000;
const TRIES = 12;

/**
 * Publishes the Worker that will hold a rental's lease, and answers how to ask
 * it. For a while after a deploy some requests still reach the version before
 * it, which refuses a new token without looking at the lease, or, under a name
 * just published, no Worker at all: `again` has to hold of both, which
 * `isRefusal` tells.
 */
export async function leaseWorker<Lease extends { deadline?: number }>(
  io: Runtime,
  account: Account,
  directory: string,
  published: Published,
  schema: z.ZodType<Lease>,
  secrets: Record<string, string>,
) {
  const origin = await deploy(io, account, directory, published, secrets);
  const { token, path, again } = published;
  const url = `${origin}${path}`;
  const lease = async (
    method: 'GET' | 'POST' | 'DELETE' = 'GET',
    tries = TRIES,
  ) =>
    retrying(io, {
      act: async () =>
        api({ subject: 'The lease', url, token, method }, schema),
      again,
      tries,
    });
  /** Waits for the Worker just published to answer, with no rental still in it. */
  async function ready(tries = TRIES): Promise<void> {
    if (!tries)
      throw new PublicError('Worker unavailable or previous lease pending');
    const response = await lease('GET', 1).catch(() => null);
    if (response === null) {
      await io.sleep(WAIT_MS);
      return ready(tries - 1);
    }
    if (response.deadline !== undefined)
      throw new PublicError('The previous rental is still closing');
  }
  return { origin, lease, ready };
}

type ArmedUntilParams = { deadline?: number };

/** When the lease just armed ends. Fails unless that is a full rental away. */
export function armedUntil(io: Runtime, { deadline = 0 }: ArmedUntilParams) {
  const left = (deadline - io.now()) / 1000;
  if (left <= seconds - 60 || left > seconds + 5)
    throw new PublicError('Invalid shutdown time');
  return deadline;
}
