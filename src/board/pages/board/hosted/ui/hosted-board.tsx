import 'server-only';

import type { Viewport } from 'next';
import path from 'node:path';

import { constructMetadata } from '@/kernel/shared/seo/index.server-only';

import {
  boardDir,
  boardFile,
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

/** Under the notch and the home bar too, which the toolbar keeps clear of. */
const viewport: Viewport = { viewportFit: 'cover' };

/** The repository, from the site's directory, which every build is entered in. */
const REPO = path.join(process.cwd(), '../..');

/**
 * What the router exports for the board `name`: its page, unlisted, at the
 * address its `served.json` gives, and `files`, the route for what the page
 * shows, mounted under that address as `[folder]/[file]`.
 */
export async function hostedBoard(name: string) {
  const board = boardFile(REPO, name);
  const { address } = await readServed(board);
  const dir = boardDir(board);
  const pictures = filed(IMAGES, dir, await imagesOf(board));
  const icons = filed(ICONS, path.join(dir, ICONS), await iconsOf(board));
  return {
    metadata: constructMetadata({
      title: await readTitle(board),
      path: address,
      hidden: true,
    }),
    viewport,
    files: fileRoute(pictures, icons),
    Page: async () => (
      <BoardViewer
        {...{ address }}
        items={await readItems(board)}
        pictures={await pictureSizes(pictures)}
        faces={FACES}
      />
    ),
  };
}
