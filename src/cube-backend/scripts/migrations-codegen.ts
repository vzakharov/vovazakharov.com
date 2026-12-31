#!/usr/bin/env tsx

/**
 * Writes the migrations of each Durable Object's tables from their
 * declarations, where the object imports them:
 *
 *   pnpm db:cube:codegen [--name <what the migration does>]
 *
 * drizzle-kit writes a migration only when the declarations have moved past
 * the last one, and like `pnpm styles:codegen` this **exits non-zero when it
 * wrote**, so a vet run both writes a forgotten migration and reports it.
 * A migration once deployed is never edited, only followed by another.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SRC = 'src/cube-backend';

/**
 * The files declaring each object's tables, and where its migrations go. An
 * object runs one line of migrations, so every slice keeping tables in it is
 * named in its one glob. What such a file imports by `@/` is types alone:
 * drizzle-kit runs it, and resolves no alias.
 */
const OBJECTS = [
  {
    tables: `${SRC}/entities/account/model/table.ts`,
    out: `${SRC}/entities/account/model/migrations`,
  },
  {
    tables: `${SRC}/{entities/ledger,features/beings/rows}/model/table.ts`,
    out: `${SRC}/widgets/world/model/migrations`,
  },
];

/** Every file under `out`, named and with its content. */
const snapshot = (out: string): string =>
  fs.existsSync(out)
    ? fs
        .readdirSync(out, { recursive: true, encoding: 'utf8' })
        .map((file) => path.join(out, file))
        .filter((file) => fs.statSync(file).isFile())
        .toSorted((a, b) => a.localeCompare(b))
        .map((file) => `${file}\n${fs.readFileSync(file, 'utf8')}`)
        .join('\n')
    : '';

for (const { tables, out } of OBJECTS) {
  const before = snapshot(out);
  execFileSync(
    'drizzle-kit',
    [
      'generate',
      '--dialect=sqlite',
      '--driver=durable-sqlite',
      `--schema=${tables}`,
      `--out=${out}`,
      ...process.argv.slice(2),
    ],
    { stdio: 'inherit' },
  );
  if (snapshot(out) !== before) {
    process.stderr.write(
      `The tables had moved past their migrations; ${out} now holds one more.\n`,
    );
    process.exitCode = 1;
  }
}
