import { execFileSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';

import { fetchParsed } from '@/kernel/shared/http';
import type { WithUrl } from '@/kernel/shared/typings';

/**
 * The one error whose message a rental's scripts print, in a public workflow
 * log. So the message is fixed text: never a URL, an answer or another error's
 * words.
 */
export class PublicError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'PublicError';
  }
}

/** What names the caller to an API, as a bearer token. */
export type Bearing = { token: string };

type Call = WithUrl &
  Bearing & {
    /** What is being asked, in words for the public log. */
    subject: string;
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
  };

/** Whether `error` is an API turning the caller away, before doing anything it asked. */
export const isRefusal = (error: unknown) =>
  error instanceof PublicError && error.message.endsWith(' answered 403');

/** Asks an API, and answers with what `schema` makes of its JSON. */
export async function api<T>(
  { subject, url, token, method = 'GET', body }: Call,
  schema: z.ZodType<T>,
): Promise<T> {
  try {
    return await fetchParsed(url, schema, PublicError, {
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
    if (!(error instanceof PublicError)) throw error;
    // The URL can name an account or a rental.
    throw new PublicError(error.message.replace(url, subject), {
      cause: error,
    });
  }
}

/**
 * What `stages` says the program that ended in `error` was doing, by its exit
 * status, to end a sentence with: ` while starting Chrome`, or nothing.
 */
export function whileAt(error: unknown, stages: ReadonlyMap<number, string>) {
  const failure = z.object({ status: z.number() }).safeParse(error);
  const stage = failure.success ? stages.get(failure.data.status) : undefined;
  return stage === undefined ? '' : ` while ${stage}`;
}

/** The clock, the log and the programs a launch runs, which a test replaces. */
export const runtime = {
  now: () => Date.now(),
  sleep: async (ms: number) => sleep(ms),
  log: (message: string) => {
    process.stdout.write(`${message}\n`);
  },
  /** Runs `file` to its end. Of the workflow's secrets it sees only what `env` holds. */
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
