/** What a board's files are on disk, and reading them. */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';

import type { Item } from '@/board/entities/item';

import { decodeTitle } from './board-file.ts';
import { boardDir, type BoardFiles, decodeBoardFiles } from './board-files.ts';

/** A `catch` handler giving `fallback` for a path that does not exist, and rethrowing the rest. */
const ifMissing =
  <T>(fallback: T) =>
  (error: unknown): T => {
    if (z.object({ code: z.literal('ENOENT') }).safeParse(error).success)
      return fallback;
    throw error;
  };

/** A directory's entries, none where it does not exist. */
const entries = async (dir: string): Promise<string[]> =>
  readdir(dir).catch(ifMissing<string[]>([]));

/** The board's hand-drawn SVG icons, shipped beside the page as `icons/<name>.svg`. */
export const ICONS = 'icons';
/** Where a board's pictures are shipped, as `images/<file>`. */
export const IMAGES = 'images';

const isZoneFile = (name: string): boolean => name.endsWith('.yaml');

/** Every board there is: each `src/<name>-board` app is one. */
export const boardNames = async (repo: string): Promise<string[]> =>
  (await readdir(path.join(repo, 'src'))).flatMap(
    (app) => /^(.+)-board$/.exec(app)?.[1] ?? [],
  );

/** The board's own file, then its zones' in name order. */
export async function readBoardFiles(board: string): Promise<BoardFiles> {
  const zones = (await entries(boardDir(board)))
    .filter((name) => isZoneFile(name))
    .toSorted()
    .map((name) => path.join(boardDir(board), name));
  const paths = [board, ...zones];
  const texts = await Promise.all(
    paths.map(async (file) => readFile(file, 'utf8')),
  );
  return new Map(paths.map((file, at) => [file, texts[at] ?? '']));
}

export const readItems = async (board: string): Promise<Item[]> =>
  decodeBoardFiles(board, await readBoardFiles(board));

/** The board's title, from its own file. */
export const readTitle = async (board: string): Promise<string> =>
  decodeTitle(await readFile(board, 'utf8'));

/** The pictures the board shows, by file name, each beside the zone files. */
export const imagesOf = async (board: string): Promise<string[]> => [
  ...new Set(
    (await readItems(board)).flatMap((item) =>
      item.kind === 'image' ? [path.basename(item.src)] : [],
    ),
  ),
];

export const iconsOf = async (board: string): Promise<string[]> =>
  entries(path.join(boardDir(board), ICONS));
