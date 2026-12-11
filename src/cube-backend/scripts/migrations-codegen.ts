#!/usr/bin/env tsx

/**
 * Writes the migrations of the account objects' table from its declaration,
 * where the object imports them:
 *
 *   pnpm db:cube:codegen [--name <what the migration does>]
 *
 * drizzle-kit writes a migration only when the declaration has moved past the
 * last one, and like `pnpm styles:codegen` this **exits non-zero when it
 * wrote**, so a vet run both writes a forgotten migration and reports it.
 * A migration once deployed is never edited, only followed by another.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SCHEMA = 'src/cube-backend/entities/account/model/table.ts';
const OUT = 'src/cube-backend/entities/account/model/migrations';

/** Every file under `OUT`, named and with its content. */
const snapshot = (): string =>
  fs.existsSync(OUT)
    ? fs
        .readdirSync(OUT, { recursive: true, encoding: 'utf8' })
        .map((file) => path.join(OUT, file))
        .filter((file) => fs.statSync(file).isFile())
        .toSorted((a, b) => a.localeCompare(b))
        .map((file) => `${file}\n${fs.readFileSync(file, 'utf8')}`)
        .join('\n')
    : '';

const before = snapshot();
execFileSync(
  'drizzle-kit',
  [
    'generate',
    '--dialect=sqlite',
    '--driver=durable-sqlite',
    `--schema=${SCHEMA}`,
    `--out=${OUT}`,
    ...process.argv.slice(2),
  ],
  { stdio: 'inherit' },
);
if (snapshot() !== before) {
  process.stderr.write(
    `The account table had moved past its migrations; ${OUT} now holds one more.\n`,
  );
  process.exit(1);
}
