#!/usr/bin/env tsx

import { spawnSync } from 'node:child_process';
import nodePath from 'node:path';

import { launch } from './lib/flight.ts';
import { FlightError, type Runtime, runtime } from './lib/runtime.ts';

/** The longest the measuring may take, well inside a rental of 30 minutes. */
const MEASURING_MS = 840_000;
const BUNDLE_BYTES = 512 * 1024 * 1024;

let isMeasured = false;

/**
 * Times /cube on the rented machine, given the `ssh` arguments that reach it.
 * Nothing it sends there is a secret, and all it prints is what `run.sh` says.
 */
function measure(ssh: string[]): void {
  const here = import.meta.dirname;
  const bundle = spawnSync(
    'tar',
    [
      ...['-czf', '-', '-C', nodePath.join(here, 'cube-bench')],
      ...['page.js', 'serve.py', 'plan.json', 'run.sh', 'sites'],
      ...['-C', here, 'container.sh'],
    ],
    { maxBuffer: BUNDLE_BYTES },
  );
  if (bundle.status !== 0) throw new FlightError('No bundle to measure with');
  runtime.log(`Sending ${String(Math.round(bundle.stdout.length / 1e6))} MB`);
  const command =
    'set -eu; cd "$(mktemp -d)"; chmod 755 .; tar xzf -; exec bash run.sh 2>&1';
  const told = spawnSync('ssh', [...ssh, command], {
    input: bundle.stdout,
    timeout: MEASURING_MS,
    maxBuffer: BUNDLE_BYTES,
  });
  runtime.log(told.stdout.toString());
  runtime.log(`The measuring ended with ${String(told.status ?? told.signal)}`);
  isMeasured = told.status === 0;
}

/**
 * The flight's own runtime, but for the one command that would start Island on
 * the rented machine: the cube is timed in its place, and the flight then fails
 * there, which closes its lease and mails no link.
 */
const measuring: Runtime = {
  ...runtime,
  exec: (file, args, timeout, input, env) => {
    if (file !== 'ssh' || args.at(-1)?.includes('desktop.sh') !== true)
      return runtime.exec(file, args, timeout, input, env);
    measure(args.slice(0, -1));
    throw new FlightError('Measured');
  },
};

try {
  await launch(process.env, measuring);
} catch (error) {
  if (isMeasured) {
    runtime.log('Measured. Ending the rental.');
  } else {
    // Provider, SSH and schema errors can contain credentials and guest links.
    process.stderr.write(
      error instanceof FlightError ? error.message : 'Island operation failed',
    );
    process.exitCode = 1;
  }
}
