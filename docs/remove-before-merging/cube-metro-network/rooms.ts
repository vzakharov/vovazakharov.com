// The walls of a window of floor 20 as the game has them, for draw-rooms.py. From the repository's root:
//   node --import tsx <this> <x> <y> <wide> <high> [<cells a side of a region, 8>]     in rooms; JSON to stdout
// `east` and `south` are each room's far walls, row by row: 0 shut, 1 a passage or a gap, 2 a door.
// `region` is the region each room is in.
import { cellOf, SIDE, wallOf } from './floor';

const [x0, y0, wide, high, k = 8] = process.argv.slice(2).map(Number) as [number, number, number, number, number?];
const rows = <T,>(of: (x: number, y: number) => T): T[][] =>
  Array.from({ length: high + 1 }, (_, y) => Array.from({ length: wide + 1 }, (__, x) => of(x0 - 1 + x, y0 - 1 + y)));
console.log(JSON.stringify({
  x0, y0, wide, high,
  // One room more to the west and the north, whose far walls are the window's own near ones.
  east: rows((x, y) => wallOf(x, y, 'east')),
  south: rows((x, y) => wallOf(x, y, 'south')),
  region: rows((x, y) => cellOf(y * SIDE + x).map((c) => Math.floor(c / k)).join('/')),
}));
