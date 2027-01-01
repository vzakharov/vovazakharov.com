import 'server-only';

import path from 'node:path';

import {
  boardDir,
  ICONS,
  iconsOf,
  IMAGES,
  imagesOf,
  readItems,
  readServed,
  readTitle,
} from '@/board/features/filing/index.no-browser';
import {
  fileRoute,
  pictureSizes,
} from '@/board/features/pictures/index.server-only';

import { BoardViewer } from '../../canvas/index.ts';
import { FACES } from '../config/fonts.ts';

/** Each of `names` on disk, by the address its item gives it. */
const filed = (
  folder: string,
  dir: string,
  names: readonly string[],
): Map<string, string> =>
  new Map(names.map((name) => [`${folder}/${name}`, path.join(dir, name)]));

/**
 * The board in the file `board` as a page at the address its `served.json`
 * gives, and the route for the files it shows, mounted under that address as
 * `[folder]/[file]`.
 */
export async function hostedBoard(board: string) {
  const served = await readServed(board);
  if (served === undefined) throw new Error(`no served.json beside ${board}`);
  const { address } = served;
  const dir = boardDir(board);
  const pictures = filed(IMAGES, dir, await imagesOf(board));
  const icons = filed(ICONS, path.join(dir, ICONS), await iconsOf(board));
  return {
    address,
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
