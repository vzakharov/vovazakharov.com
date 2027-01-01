/** Which files are boards': `src/<x>-board/app/config/**.yaml`, a board's own file and its zones'. */
import { readdir } from 'node:fs/promises';
import path from 'node:path';

import {
  boardFile,
  boardNames,
} from '@/board/features/filing/index.no-browser';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

const BOARD_FILE = /^src\/([^/]+-board)\/app\/config\/.+\.yaml$/;

/** The app a board file belongs to, by its path from the repo root; undefined for any other file. */
export const boardOf = (file: string): string | undefined =>
  BOARD_FILE.exec(file)?.[1];

/** Every board file in the worktree, by its path from the repo root. */
export async function boardFiles(): Promise<string[]> {
  const names = await boardNames(REPO_ROOT);
  const nested = await Promise.all(
    names.map(async (name) => {
      const config = path.dirname(boardFile('', name));
      const files = await readdir(path.join(REPO_ROOT, config), {
        recursive: true,
      });
      return files.map((file) => path.join(config, file));
    }),
  );
  return nested
    .flat()
    .filter((file) => boardOf(file) !== undefined)
    .toSorted();
}
