/**
 * What `scripts/cube-ledger.sh` writes, on standard output:
 *
 *   tsx src/cube/scripts/kept-ledger.ts keep <server's> [<kept before>]
 *   tsx src/cube/scripts/kept-ledger.ts bake <kept>
 */
import { readFileSync } from 'node:fs';

import { bakedFrom, entriesIn, filed, keeping } from './lib/kept-ledger';

const [task, path, before] = process.argv.slice(2);
if ((task !== 'keep' && task !== 'bake') || path === undefined)
  throw new Error('usage: kept-ledger.ts keep <file> [<before>] | bake <file>');

const read = (file: string) => entriesIn(readFileSync(file, 'utf8'));
const entries = read(path);

process.stdout.write(
  filed(
    task === 'bake'
      ? bakedFrom(entries)
      : keeping(before === undefined ? [] : read(before), entries),
  ),
);
