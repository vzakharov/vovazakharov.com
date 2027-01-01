import 'server-only';

import path from 'node:path';

import { keptIn } from '@/kernel/shared/cache';

import {
  boardAddress,
  boardDir,
  boardFile,
  boardNames,
  ICONS,
  iconsOf,
  IMAGES,
  imagesOf,
} from '@/board/features/filing/index.no-browser';
import { servedFiles } from '@/board/features/pictures/index.server-only';

/** The board an address names: the first folder of `/<board>/board`. */
export type WithBoard = { board: string };

/** The repository, from the site's directory, which every build is entered in. */
const REPO = path.join(process.cwd(), '../..');

/** Each of `names` on disk, by the address its item gives it. */
const filed = (
  folder: string,
  dir: string,
  names: readonly string[],
): Map<string, string> =>
  new Map(names.map((name) => [`${folder}/${name}`, path.join(dir, name)]));

async function opened(name: string) {
  const board = boardFile(REPO, name);
  const dir = boardDir(board);
  const pictures = filed(IMAGES, dir, await imagesOf(board));
  const icons = filed(ICONS, path.join(dir, ICONS), await iconsOf(board));
  return {
    board,
    address: boardAddress(name),
    pictures,
    files: servedFiles(pictures, icons),
  };
}

const boards = new Map<string, ReturnType<typeof opened>>();

/** The board `name` and what its page shows. Kept, since measuring its pictures afresh for each file served takes the build minutes. */
export const hostedBoard = async (name: string): ReturnType<typeof opened> =>
  keptIn(boards, name, opened);

/** Every board there is, as the router's `[board]`. */
export const boardParams = async (): Promise<WithBoard[]> =>
  (await boardNames(REPO)).map((board) => ({ board }));
