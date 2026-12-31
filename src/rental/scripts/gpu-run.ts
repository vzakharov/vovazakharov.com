#!/usr/bin/env tsx

/**
 * One step of `.github/workflows/gpu-run.yml`, whose log is public:
 *
 *   decide    whether a card may be rented now; rents nothing
 *   rent      rents one and readies its browser
 *   clean-up  destroys what `rent` rented, and confirms it
 *   build     builds what the script plays, where it plays an export
 *   play      runs the script, in the checkout `CHECKOUT`
 *   report    says what drew the run, and why it was not a card
 *
 * `decide` and `rent` end well either way, setting the output `reason` where the
 * run is to fall back to software; `rent` otherwise sets `browser`.
 */

import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import nodePath from 'node:path';
import { z } from 'zod';

import { cleanUp, decide, rent } from './lib/renting.ts';
import { PublicError, runtime } from './lib/runtime.ts';
import { argsSchema, buildOf, commandOf, scriptSchema } from './lib/scripts.ts';

import { drawnReport } from '@/kernel/scripts/lib/drawn-report';

const variable = (name: string) => z.string().min(1).parse(process.env[name]);

const output = (name: string, value: string) => {
  appendFileSync(variable('GITHUB_OUTPUT'), `${name}=${value}\n`);
};

/** What went wrong, in words fit for a public log. */
const told = (error: unknown) =>
  error instanceof PublicError
    ? error.message
    : 'Something unexpected went wrong while renting';

/** Runs `step`, or falls back for whatever it fails with. */
async function orFallBack(step: () => Promise<void>) {
  try {
    await step();
  } catch (error) {
    const reason = told(error);
    runtime.log(`::warning title=No rented card::${reason}`);
    output('reason', reason);
  }
}

/** Runs `pnpm` in the checkout, and leaves this step to end as it does. */
function inCheckout(args: string[]) {
  const { status } = spawnSync('pnpm', args, {
    cwd: variable('CHECKOUT'),
    stdio: 'inherit',
  });
  process.exitCode = status ?? 1;
}

/** The module by which a checkout's scripts find a rented browser. */
const RENTED_BROWSER = 'src/kernel/scripts/lib/rented-browser.ts';

const asked = () => scriptSchema.parse(process.env['SCRIPT']);

function report() {
  const reason = process.env['REASON'] ?? '';
  const drawn = drawnReport(variable('RENDERER_REPORT'));
  const written = nodePath.join(variable('CHECKOUT'), 'tmp');
  mkdirSync(written, { recursive: true });
  writeFileSync(
    nodePath.join(written, 'renderer.json'),
    JSON.stringify(
      {
        ...(drawn ?? { renderer: 'unknown: no browser reported it' }),
        ...(reason !== '' && { reason }),
      },
      null,
      2,
    ),
  );
  const lines = [
    drawn === undefined
      ? '**What drew this is unknown**: no browser reported it'
      : `**${drawn.isRented ? 'Drawn on a rented card' : 'Drawn in software, not on a card'}**: ${drawn.renderer}`,
    ...(reason === '' ? [] : [`Why not a card: ${reason}`]),
  ];
  runtime.log(lines.join('\n'));
  appendFileSync(variable('GITHUB_STEP_SUMMARY'), `${lines.join('\n\n')}\n`);
}

const steps: Record<string, () => Promise<void> | void> = {
  decide: async () =>
    orFallBack(async () => {
      // Not for another run: `rent` waits in the workflow's queue until it is over.
      const { gpu_name, dph_total } = await decide(runtime, process.env, [
        'island',
      ]);
      runtime.log(`On offer: ${gpu_name} at $${dph_total.toFixed(3)}/h`);
    }),
  rent: async () =>
    orFallBack(async () => {
      // An older commit would draw in software beside a card being paid for.
      if (!existsSync(nodePath.join(variable('CHECKOUT'), RENTED_BROWSER)))
        throw new PublicError('This commit is from before rented browsers');
      output('browser', await rent(runtime, process.env));
    }),
  'clean-up': async () => {
    const failure = await cleanUp(runtime, process.env).then(() => null, told);
    if (failure === null) return;
    runtime.log(`::error title=Rental::${failure}`);
    process.exit(1);
  },
  build: () => {
    const site = buildOf(asked());
    if (site !== undefined) inCheckout(['build', site]);
  },
  play: () => {
    inCheckout(commandOf(asked(), argsSchema.parse(process.env['ARGS'])));
  },
  report,
};

const step = steps[process.argv[2] ?? ''];
if (!step) throw new Error(`Name a step: ${Object.keys(steps).join(', ')}`);
await step();
