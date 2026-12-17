import { execFileSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

// Only fixed messages may reach the public workflow log.
export class FlightError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'FlightError';
  }
}

export const runtime = {
  now: () => Date.now(),
  sleep: async (ms: number) => sleep(ms),
  log: (message: string) => {
    process.stdout.write(`${message}\n`);
  },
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
  async api(
    url: string,
    token: string,
    method = 'GET',
    body?: unknown,
  ): Promise<unknown> {
    const response = await fetch(url, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    if (!response.ok)
      throw new FlightError(`API returned HTTP ${response.status}`);
    return response.json();
  },
};
export type Runtime = typeof runtime;
