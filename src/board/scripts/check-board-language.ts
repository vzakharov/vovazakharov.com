/**
 * Fails when any board's files carry Cyrillic. `board sync` stops the same
 * lines where a live edit brings them in; this is the backstop for a hand edit.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { boardFiles } from './lib/board-paths.ts';
import { failOnRussian } from './lib/cyrillic.ts';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

const files = (await boardFiles()).map((file) => path.join(REPO_ROOT, file));
const texts = await Promise.all(
  files.map(async (file) => readFile(file, 'utf8')),
);
failOnRussian(
  new Map(files.map((file, at) => [file, texts[at] ?? ''])),
  'a board is English, quotes translated',
);
