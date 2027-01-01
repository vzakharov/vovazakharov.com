// Floor 20 of the planted world, read lazily: what each wall is, whose each room is, and dice of a seed.
import { maze } from '@/cube/entities/world/maze/model/maze';
import { planted } from '@/cube/entities/world/wall/model/planted';

export const N = 20;
/** Rooms a side. A room is numbered `y * SIDE + x`. */
export const SIDE = 2 ** (N - 1);
/** Rooms a side of the smallest region, the maze's own unit: a cell. */
export const CELL = 16;

const world = maze(planted);
const walls = new Map<number, number>();
const cells = new Map<number, [number, number]>();

/** Forgets what was read, to be called between starts: a start reads up to some 100,000 rooms. */
export function afresh(): void {
  walls.clear();
  cells.clear();
}

export const seeded = (seed: number): (() => number) => {
  let s = seed;
  const roll = () => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 20; i += 1) roll();
  return roll;
};

/** The wall on a room's far side: 0 shut, 1 a passage or a gap, 2 a door. */
export function wallOf(x: number, y: number, across: 'east' | 'south'): number {
  if (x < 0 || y < 0 || x >= SIDE || y >= SIDE) return 0;
  if ((across === 'east' ? x : y) === SIDE - 1) return 0;
  const key = (y * SIDE + x) * 2 + (across === 'east' ? 0 : 1);
  let wall = walls.get(key);
  if (wall === undefined) {
    const kind = world.cutKind(N, { across, x: BigInt(x), y: BigInt(y) });
    wall = kind === 'wall' ? 0 : kind === 'door' ? 2 : 1;
    walls.set(key, wall);
  }
  return wall;
}

/** The rooms one step from `room`. */
export function nexts(room: number): number[] {
  const [x, y] = [room % SIDE, Math.floor(room / SIDE)];
  const out: number[] = [];
  if (wallOf(x, y, 'east')) out.push(room + 1);
  if (wallOf(x - 1, y, 'east')) out.push(room - 1);
  if (wallOf(x, y, 'south')) out.push(room + SIDE);
  if (wallOf(x, y - 1, 'south')) out.push(room - SIDE);
  return out;
}

/** What stands between two neighbouring rooms, as `wallOf` tells it. */
export function between(a: number, b: number): number {
  const first = Math.min(a, b);
  const across = Math.abs(a - b) === 1 ? 'east' : 'south';
  return wallOf(first % SIDE, Math.floor(first / SIDE), across);
}

/** The cell a room belongs to, of the unbent grid: the bends are in this answer. */
export function cellOf(room: number): [number, number] {
  let cell = cells.get(room);
  if (cell === undefined) {
    const at = { x: BigInt(room % SIDE), y: BigInt(Math.floor(room / SIDE)) };
    const owner = world.ownerOf(N, at);
    cell = [Number(owner.x), Number(owner.y)];
    cells.set(room, cell);
  }
  return cell;
}

/** Whether two rooms are in one region of `k` cells a side. Only powers of two are regions of the maze. */
export function isSameRegion(a: number, b: number, k: number): boolean {
  const [p, q] = [cellOf(a), cellOf(b)];
  return [0, 1].every((i) => Math.floor(p[i]! / k) === Math.floor(q[i]! / k));
}
