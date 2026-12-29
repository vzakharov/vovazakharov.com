/** Which files are boards': `src/<x>-board/app/config/**.yaml`, a board's own file and its zones'. */
import { readdir } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@/kernel/scripts/lib/repo-root';

const BOARD_FILE = /^src\/([^/]+-board)\/app\/config\/.+\.yaml$/;

/** The app a board file belongs to, by its path from the repo root; undefined for any other file. */
export const boardOf = (file: string): string | undefined =>
  BOARD_FILE.exec(file)?.[1];

/** Every board file in the worktree, by its path from the repo root. */
export async function boardFiles(): Promise<string[]> {
  const apps = (await readdir(path.join(REPO_ROOT, 'src'))).filter((name) =>
    name.endsWith('-board'),
  );
  const nested = await Promise.all(
    apps.map(async (app) => {
      const config = path.join('src', app, 'app/config');
      const names = await readdir(path.join(REPO_ROOT, config), {
        recursive: true,
      });
      return names.map((name) => path.join(config, name));
    }),
  );
  return nested
    .flat()
    .filter((file) => boardOf(file) !== undefined)
    .toSorted();
}
