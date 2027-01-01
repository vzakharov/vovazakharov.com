import { unlinkSync, writeFileSync } from 'node:fs';
import nodePath from 'node:path';
import { z } from 'zod';

import type { Named, Routed } from '@/kernel/shared/typings';

import {
  api,
  type Bearing,
  PublicError,
  type Question,
  type Retried,
  retrying,
  type Runtime,
} from './runtime.ts';
import type { publishingSchema } from './settings.ts';
import { seconds } from './vast.ts';

type Account = z.infer<typeof publishingSchema>;

/** Where Cloudflare's API keeps this account. */
export const accountUrl = ({ CLOUDFLARE_ACCOUNT_ID }: Account) =>
  `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}`;

/**
 * `route` is where it will answer about the lease, and `token` to whom. `again`
 * judges every request about the lease, the one that arms it included.
 */
type Published = Named &
  Bearing &
  Routed &
  Retried & {
    /** Its `wrangler.jsonc`. */
    config: string;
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
    await retrying(io, { act: publish, again: () => true, attempts: 5 });
  } finally {
    unlinkSync(path);
  }
  return `https://${name}.${subdomain}.workers.dev`;
}

const ATTEMPTS = 12;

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
  const { token, route, again } = published;
  const url = `${origin}${route}`;
  const ask = async (method: Question['method']) =>
    api({ subject: 'The lease', url, token, method }, schema);
  const lease = async (method: Question['method'] = 'GET') =>
    retrying(io, { act: async () => ask(method), again, attempts: ATTEMPTS });
  /** Waits for the Worker just published to answer, with no rental still in it. */
  async function ready() {
    const { deadline } = await retrying(io, {
      act: async () => ask('GET'),
      again: () => true,
      attempts: ATTEMPTS,
    }).catch((error: unknown) => {
      throw new PublicError('Worker unavailable or previous lease pending', {
        cause: error,
      });
    });
    if (deadline !== undefined)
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
