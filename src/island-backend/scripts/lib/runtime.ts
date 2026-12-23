import { execFileSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import type { z } from 'zod';

import { fetchParsed } from '@/kernel/shared/http';
import type { WithUrl } from '@/kernel/shared/typings';

/**
 * The one error whose message `launch.ts` prints, in a public workflow log. So
 * the message is fixed text: never a URL, an answer or another error's words.
 */
export class FlightError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'FlightError';
  }
}

type Call = WithUrl & {
  /** What is being asked, in words for the public log. */
  subject: string;
  token: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
};

/** Asks an API, and answers with what `schema` makes of its JSON. */
export async function api<T>(
  { subject, url, token, method = 'GET', body }: Call,
  schema: z.ZodType<T>,
): Promise<T> {
  try {
    return await fetchParsed(url, schema, FlightError, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
  } catch (error) {
    if (!(error instanceof FlightError)) throw error;
    // The URL can name an account or a rental.
    throw new FlightError(error.message.replace(url, subject), {
      cause: error,
    });
  }
}

/** The clock, the log and the programs a launch runs, which a test replaces. */
export const runtime = {
  now: () => Date.now(),
  sleep: async (ms: number) => sleep(ms),
  log: (message: string) => {
    process.stdout.write(`${message}\n`);
  },
  /** Runs `file` to its end, with none of the workflow's secrets in its environment unless `env` hands it some. */
  exec: (
    file: string,
    args: string[],
    timeout: number,
    input?: Buffer,
    env?: NodeJS.ProcessEnv,
  ) =>
    execFileSync(file, args, {
      timeout,
      input,
      stdio: 'pipe',
      maxBuffer: 16 * 1024 * 1024,
      env: env ?? {
        NODE_ENV: 'production',
        PATH: process.env['PATH'],
        HOME: process.env['HOME'],
      },
    }),
};
export type Runtime = typeof runtime;
