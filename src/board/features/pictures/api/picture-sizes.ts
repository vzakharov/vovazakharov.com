import 'server-only';

import sharp from 'sharp';

import type { PictureSizes } from '../lib/ladder.ts';

/** The size of each picture, `files` holding its path on disk by its item's `src`. */
export async function pictureSizes(
  files: ReadonlyMap<string, string>,
): Promise<PictureSizes> {
  return Object.fromEntries(
    await Promise.all(
      [...files].map(async ([src, file]) => {
        const { width, height } = await sharp(file).metadata();
        return [src, { width, height }] as const;
      }),
    ),
  );
}
