import 'server-only';

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

import type { WithFile } from '@/kernel/shared/typings';

import { rungsOf, servedPicture, sizeOf, WHOLE } from '../lib/ladder.ts';
import { pictureSizes } from './picture-sizes.ts';

/** A file's address under its board's: `<folder>/<file>`. */
export type ServedFile = WithFile & { folder: string };

const TYPES: Readonly<Record<string, string>> = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml; charset=utf-8',
};

/** What a served address is made from: a file as it is, or a picture shrunk to a width. */
type Made = { diskPath: string; shrunkTo?: number };

async function everyFile(
  pictures: ReadonlyMap<string, string>,
  icons: ReadonlyMap<string, string>,
): Promise<Map<string, Made>> {
  const sizes = await pictureSizes(pictures);
  return new Map<string, Made>([
    ...[...icons].map(([src, from]) => [src, { diskPath: from }] as const),
    ...[...pictures].flatMap(([src, from]) => {
      return rungsOf(sizeOf(sizes, src)).map(
        (rung) =>
          [
            servedPicture(src, rung),
            rung === WHOLE
              ? { diskPath: from }
              : { diskPath: from, shrunkTo: rung },
          ] as const,
      );
    }),
  ]);
}

/**
 * The files a board's page shows, and the answer that serves each. Both maps
 * hold each file's path on disk by the address its item gives it.
 */
export function servedFiles(
  pictures: ReadonlyMap<string, string>,
  icons: ReadonlyMap<string, string>,
) {
  const files = everyFile(pictures, icons);
  return {
    list: async (): Promise<ServedFile[]> =>
      [...(await files).keys()].map((address) => ({
        folder: path.posix.dirname(address),
        file: path.posix.basename(address),
      })),
    respond: async ({ folder, file }: ServedFile): Promise<Response> => {
      const made = (await files).get(`${folder}/${file}`);
      const type = TYPES[path.extname(file)];
      if (made === undefined || type === undefined)
        throw new Error(`the board serves no ${folder}/${file}`);
      const { diskPath, shrunkTo } = made;
      const bytes =
        shrunkTo === undefined
          ? await readFile(diskPath)
          : await sharp(diskPath).resize({ width: shrunkTo }).toBuffer();
      return new Response(new Uint8Array(bytes), {
        headers: { 'Content-Type': type },
      });
    },
  };
}
