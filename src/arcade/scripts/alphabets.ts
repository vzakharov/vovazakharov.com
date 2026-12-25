/**
 * Paints the arcade's tongues into one PNG under `tmp/`, each as a type
 * founder's specimen: its letters small and large, a title, and what a machine
 * says, with a scholar's Latin beside it.
 *
 *     npx tsx src/arcade/scripts/alphabets.ts 0,1,2 [--out alphabets]
 */
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { tongueAt } from '@/arcade/shared/tongue';

import { writeSheet } from './lib/sheet';
import { specimenOf } from './lib/specimen';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { out: { type: 'string', default: 'alphabets' } },
});

const SAID = [
  'PRESS BUTTON. GAME OVER!',
  'HIGH SCORE 12400',
  'GATHER ALL THE LAMPS. THE MOTHS HUNT YOU.',
  'BRING THE LAST KEY TO THE TOWER, OR FALL ASLEEP.',
  '© 1983 GARDEN MACHINES',
];

mkdirSync('tmp', { recursive: true });
const path = `tmp/${values.out}.png`;
writeSheet(
  path,
  (positionals[0] ?? '0,1,2')
    .split(',')
    .map((nth) => [
      specimenOf(
        tongueAt(Number(nth)),
        `TONGUE ${nth}`,
        'THE MOTH GARDEN',
        SAID,
      ),
    ]),
);
process.stdout.write(`${path}\n`);
