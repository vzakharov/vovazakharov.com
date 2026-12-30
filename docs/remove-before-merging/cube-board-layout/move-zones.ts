// One-off: moves whole zones of the cube board, each with everything filed in it.
// Run from the repository root, on a branch BEFORE taking main in:
//   pnpm exec tsx tmp/move-zones.ts          (writes the files)
//   pnpm exec tsx tmp/move-zones.ts --dry    (says what it would do)
//
// Safe to run twice: a zone is moved only while its frame's top left corner is
// at `from`; at `to` it is left alone; anywhere else the script stops, having
// written nothing.
import fs from 'node:fs';

import { parse } from 'yaml';

const DIR = 'src/cube-board/app/config/cube';
type Point = [number, number];
const MOVES: Record<string, { from: Point; to: Point }> = {
  maze: { from: [13856, 10510], to: [11374, -680] },
  slants: { from: [13856, 13250], to: [14780, -680] },
  beings: { from: [10450, 7810], to: [14780, 1490] },
  'beings-after': { from: [10450, 11270], to: [14780, 4950] },
  traces: { from: [10450, 14110], to: [14780, 8290] },
  keeping: { from: [12216, 14110], to: [16546, 8290] },
  presence: { from: [10450, 7100], to: [10450, 6140] },
  accounts: { from: [10450, 6140], to: [10450, 6850] },
  restrooms: { from: [10450, 15800], to: [10450, 8210] },
  arcades: { from: [13856, 7810], to: [7044, 7910] },
};

type Row = { id: string; type: string; box?: number[]; deleted?: true };
const rowsOf = (text: string): Row[] => (parse(text) as { items: Row[] }).items;
const at = (box: number[] | undefined, [x, y]: Point): boolean =>
  box?.[0] === x && box[1] === y;
const BOX = /^( {4}box: \[)(-?[\d.]+), (-?[\d.]+)(?=[,\]])/gm;

const writes = new Map<string, string>();
const strays: string[] = [];
for (const [zone, { from, to }] of Object.entries(MOVES)) {
  const file = `${DIR}/${zone}.yaml`;
  if (!fs.existsSync(file)) {
    console.log(`${zone}: not on this branch, main brings it already moved`);
    continue;
  }
  const text = fs.readFileSync(file, 'utf8');
  const frame = rowsOf(text).find(({ id }) => id === `z-${zone}`)?.box;
  let next = text;
  if (at(frame, from)) {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    let count = 0;
    next = text.replaceAll(BOX, (_, head: string, x: string, y: string) => {
      count += 1;
      return `${head}${Number(x) + dx}, ${Number(y) + dy}`;
    });
    const boxes = rowsOf(text).filter(({ box }) => box !== undefined).length;
    if (count !== boxes)
      throw new Error(`${file}: ${count} boxes matched of ${boxes}`);
    writes.set(file, next);
    console.log(`${zone}: ${count} items by (${dx}, ${dy})`);
  } else if (at(frame, to)) console.log(`${zone}: already moved`);
  else throw new Error(`${file}: frame at ${String(frame)}, neither from nor to`);

  // A card left at the old place, as when main was taken in first.
  const [x = 0, y = 0, w = 0, h = 0] =
    rowsOf(next).find(({ id }) => id === `z-${zone}`)?.box ?? [];
  for (const { id, box, deleted } of rowsOf(next)) {
    const [cx, cy] = box ?? [];
    if (cx === undefined || cy === undefined || deleted) continue;
    if (cx < x || cx > x + w || cy < y || cy > y + h)
      strays.push(`${zone}: ${id} at ${cx}, ${cy}`);
  }
}
if (strays.length > 0)
  console.log(`OUTSIDE ITS ZONE, move by hand:\n${strays.join('\n')}`);
if (!process.argv.includes('--dry'))
  for (const [file, text] of writes) fs.writeFileSync(file, text);
