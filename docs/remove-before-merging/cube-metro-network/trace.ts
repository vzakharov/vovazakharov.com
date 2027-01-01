// Traces floor 20's region borders as the game lays them, and checks them against whose each room is.
// Run from the repository's root, `node --import tsx <this> …`, its output under tmp/regions/:
//   trace <out.bin> <axis 0|1> <every> <step> <line from> <line to> <along from> <along to> <least>
//   check x <every> <count> [<from> <to>]     places on borders, compared with the game's `ownerOf`
//   rough x <least> <count>                   how far skipping the bends narrower than 2^least puts a border off
// Distances are in rooms. `least` 7 is good for the whole floor (20 rooms off at most), 4 for a close-up (3 at most).
import { writeFileSync } from 'node:fs';
import { diceOf } from '@/cube/entities/world/maze/model/maze-dice';
import { lenses } from '@/cube/entities/world/maze/model/maze-lens';
import { bends, TILE_SPAN } from '@/cube/entities/world/maze/model/maze-bends';
import { maze } from '@/cube/entities/world/maze/model/maze';
import { planted } from '@/cube/entities/world/wall/model/planted';
import { CELL, N, SIDE } from './floor';

const [mode, out, ...rest] = process.argv.slice(2);
const { lensAt, unlensed } = lenses(diceOf(planted).push);
const tiles = bends();
/** The same without the bends narrower than 2^least rooms, the last to be undone. */
function roughly(x: number, y: number, least: number): [number, number] {
  const wide = 2 ** least;
  const node = (v: number) => Math.min(Math.floor(v / wide), SIDE / wide - 1);
  const [i, j] = [node(x), node(y)];
  const tile = tiles.tileAt(N, least, { x: BigInt(Math.floor(i / TILE_SPAN)), y: BigInt(Math.floor(j / TILE_SPAN)) });
  const [east, south] = unlensed(tiles.bendsFrom(tile, i % TILE_SPAN, j % TILE_SPAN), [x - wide * i, y - wide * j]);
  return [wide * i + east, wide * j + south];
}
/** The place on the floor that the unbent grid's point (x, y), in rooms, comes from. */
function placeOf(x: number, y: number): [number, number] {
  const cell = (v: number) => Math.min(Math.floor(v / CELL), SIDE / CELL - 1);
  const [cx, cy] = [cell(x), cell(y)];
  const lens = lensAt(N, { x: BigInt(cx), y: BigInt(cy) });
  const [east, south] = unlensed(lens, [x - CELL * cx, y - CELL * cy]);
  return [CELL * cx + east, CELL * cy + south];
}
if (mode === 'trace') {
  // axis, every, step along, from/to across in lines, from/to along in rooms
  const [axis, every, step, l0, l1, a0, a1, least] = rest.map(Number) as [number, number, number, number, number, number, number, number];
  const per = Math.round((a1 - a0) / step) + 1;
  const points = new Float64Array(2 * per * (l1 - l0));
  let at = 0;
  for (let l = l0; l < l1; l += 1)
    for (let i = 0; i < per; i += 1) {
      const [x, y] = axis === 0 ? roughly(l * every, a0 + i * step, least) : roughly(a0 + i * step, l * every, least);
      points[at++] = x; points[at++] = y;
    }
  writeFileSync(out!, new Uint8Array(points.buffer));
  console.log(mode, axis, 'lines', l0, l1, 'points', per, 'each');
} else if (mode === 'check') {
  // Every border the picture draws: a few rooms to either side of it belong to the two regions it parts.
  const every = Number(rest[0]); const count = Number(rest[1]);
  const { ownerOf } = maze(planted);
  const shift = BigInt(Math.log2(every / CELL));
  let good = 0; let near = 0; let bad = 0;
  let s = 7; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i += 1) {
    const [from, to] = rest[2] === undefined ? [0, SIDE] : [Number(rest[2]), Number(rest[3])];
    const line = Math.ceil((from + 1) / every) + Math.floor(rnd() * ((to - from) / every - 1));
    const along = from + Math.floor(rnd() * (to - from));
    const upright = rnd() < 0.5;
    const ends = [-6, 6].map((off) => {
      const [x, y] = upright ? placeOf(line * every + off, along) : placeOf(along, line * every + off);
      const cell = ownerOf(N, { x: BigInt(Math.floor(x)), y: BigInt(Math.floor(y)) });
      return Number((upright ? cell.x : cell.y) >> shift);
    });
    if (ends[0] === line - 1 && ends[1] === line) good += 1;
    else if (ends[0] !== ends[1]) near += 1;
    else bad += 1;
  }
  console.log('checked', count, 'places on borders: parted right', good, 'parted other', near, 'not parted', bad);
}

if (mode === 'rough') {
  // How far the rough place is from the exact one, in rooms.
  const least = Number(rest[0]); let most = 0; let sum = 0; const count = Number(rest[1]);
  let s = 11; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i += 1) {
    const [x, y] = [Math.floor(rnd() * SIDE), Math.floor(rnd() * SIDE)];
    const [a, b] = [placeOf(x, y), roughly(x, y, least)];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]); most = Math.max(most, d); sum += d;
  }
  console.log('least', least, 'mean', (sum / count).toFixed(1), 'most', most.toFixed(1), 'rooms');
}
