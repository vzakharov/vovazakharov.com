/**
 * A board split by zone, so no file outgrows the repo's line limit: the board's
 * own file (`app/config/island.yaml`) holds its title and every item no zone
 * holds, and each zone keeps itself and what lies in it in
 * `<the board's directory>/<zone id less "z-">.yaml`, beside the images.
 *
 * Which file an item lives in is derived from the board, never chosen: a zone
 * is its own; a sticky, image or text goes to the smallest zone its top
 * edge's midpoint lies in; a line goes with the item it starts from.
 */
import path from 'node:path';

import type { Item } from '@/board/entities/item';

import {
  appendItems,
  assertUnique,
  decodeBoard,
  type FileKind,
  removeItems,
} from './board-file.ts';

/** File path → its text. */
export type BoardFiles = ReadonlyMap<string, string>;

const EMPTY_ZONE = 'items: []\n';

/** The file of the board `name`, in the app that is its own. */
export const boardFile = (repo: string, name: string): string =>
  path.join(repo, `src/${name}-board/app/config/${name}.yaml`);

/** The name `boardFile` made `board` from. */
export const nameOf = (board: string): string => path.basename(board, '.yaml');

/** Where on the site the page of the board `name` is, as the router mounts it. */
export const boardAddress = (name: string): string => `/${name}/board`;

/** Where a board's zone files and images sit: `island.yaml`'s are in `island/`. */
export const boardDir = (board: string): string =>
  path.join(path.dirname(board), nameOf(board));

const zoneFile = (board: string, zoneId: string): string =>
  path.join(boardDir(board), `${zoneId.replace(/^z-/, '')}.yaml`);

const kindOf = (board: string, file: string): FileKind =>
  file === board ? 'board' : 'zone';

/** Every item, each with the file it is read from. */
function located(
  board: string,
  files: BoardFiles,
): { items: Item[]; fileOf: Map<string, string> } {
  const items: Item[] = [];
  const fileOf = new Map<string, string>();
  for (const [file, text] of files) {
    for (const item of decodeBoard(text, kindOf(board, file))) {
      items.push(item);
      fileOf.set(item.id, file);
    }
  }
  assertUnique(items);
  return { items, fileOf };
}

export const decodeBoardFiles = (board: string, files: BoardFiles): Item[] =>
  located(board, files).items;

type Zone = Extract<Item, { kind: 'zone' }>;

const contains = (zone: Zone, x: number, y: number): boolean =>
  x >= zone.x && x <= zone.x + zone.w && y >= zone.y && y <= zone.y + zone.h;

/** The file `item` belongs in, read off `items` as the header says. */
export function homeOf(
  board: string,
  item: Item,
  items: readonly Item[],
  seen: ReadonlySet<string> = new Set(),
): string {
  switch (item.kind) {
    case 'zone': {
      return zoneFile(board, item.id);
    }
    case 'line': {
      const from = items.find((other) => other.id === item.from);
      // A line's end may be another line; `seen` stops a pair that loops.
      if (from === undefined || seen.has(from.id)) return board;
      return homeOf(board, from, items, new Set([...seen, item.id]));
    }
    case 'sticky':
    case 'image':
    case 'text': {
      const x = item.x + (item.w ?? 0) / 2;
      const zones = items.filter(
        (other): other is Zone =>
          other.kind === 'zone' && contains(other, x, item.y),
      );
      const smallest = zones.toSorted((a, b) => a.w * a.h - b.w * b.h)[0];
      return smallest === undefined ? board : zoneFile(board, smallest.id);
    }
    default: {
      const unknown: never = item;
      throw new Error(`unknown item ${JSON.stringify(unknown)}`);
    }
  }
}

/** Every item moved to the file `homeOf` names. Returns every file whose text changes. */
export function refiled(board: string, files: BoardFiles): Map<string, string> {
  const { items, fileOf } = located(board, files);
  const arrivals = new Map<string, Item[]>();
  const removals = new Map<string, Set<string>>();
  // Zones first, so a zone's file opens on the zone it is named for.
  const zonesFirst = items.toSorted(
    (a, b) => Number(b.kind === 'zone') - Number(a.kind === 'zone'),
  );
  for (const item of zonesFirst) {
    const current = fileOf.get(item.id) ?? board;
    const home = homeOf(board, item, items);
    if (current === home) continue;
    removals.set(current, new Set([...(removals.get(current) ?? []), item.id]));
    arrivals.set(home, [...(arrivals.get(home) ?? []), item]);
  }
  return new Map(
    [...new Set([...removals.keys(), ...arrivals.keys()])].map((file) => [
      file,
      appendItems(
        removeItems(files.get(file) ?? EMPTY_ZONE, removals.get(file)),
        arrivals.get(file) ?? [],
      ),
    ]),
  );
}
