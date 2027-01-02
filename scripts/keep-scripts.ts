#!/usr/bin/env node

/**
 * Has a site's export serve the files of its earlier builds too, each for
 * `KEPT_MS` after a build stops making it:
 *
 *   pnpm exec tsx scripts/keep-scripts.ts <out> <kept>
 *
 * `<kept>` is what one run hands the next: empty or missing the first time, and
 * carried between deploys by the workflow's cache.
 */

import process from 'node:process';

import { keepScripts } from './lib/keep-scripts.ts';

const [out, kept] = process.argv.slice(2);
if (out === undefined || kept === undefined) {
  throw new Error('usage: keep-scripts.ts <out> <kept>');
}
const { files, bytes } = keepScripts(out, kept, Date.now());
process.stdout.write(
  `Still serving ${files} files of earlier builds, ${(bytes / 1e6).toFixed(1)} MB.\n`,
);
