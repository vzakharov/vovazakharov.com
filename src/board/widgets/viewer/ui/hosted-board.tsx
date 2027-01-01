import 'server-only';

import path from 'node:path';

import {
  boardDir,
  ICONS,
  iconsOf,
  imagesOf,
  readItems,
  readTitle,
} from '@/board/features/filing/index.no-browser';
import {
  fileRoute,
  pictureSizes,
} from '@/board/features/pictures/index.server-only';

import { FACES } from '../config/fonts.ts';
import { BoardViewer } from './board-viewer.tsx';

/** Each of `names` on disk, by the address its item gives it. */
const filed = (
  folder: string,
  dir: string,
  names: readonly string[],
): Map<string, string> =>
  new Map(names.map((name) => [`${folder}/${name}`, path.join(dir, name)]));

/**
 * The board in the file `board` as a page at `address`, and the route for the
 * files it shows, mounted under that address as `[folder]/[file]`.
 */
export async function hostedBoard(board: string, address: string) {
  const dir = boardDir(board);
  const pictures = filed('images', dir, await imagesOf(board));
  const icons = filed(ICONS, path.join(dir, ICONS), await iconsOf(board));
  return {
    title: await readTitle(board),
    files: fileRoute(pictures, icons),
    Board: async () => {
      const items = await readItems(board);
      return (
        <BoardViewer
          {...{ address }}
          items={items.filter((item) => item.deleted !== true)}
          pictures={await pictureSizes(pictures)}
          faces={FACES}
        />
      );
    },
  };
}
