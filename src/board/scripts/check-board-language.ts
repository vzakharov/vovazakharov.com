/**
 * Fails when any board's files carry Cyrillic: a board is written in English,
 * an operator's words on it included, translated.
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
