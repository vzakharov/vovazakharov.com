import type { Seeded } from '@/kernel/shared/typings';

import { SURFACES } from '@/cube/shared/lib/surface';
import type { Floored, Placed, Quad, Room } from '@/cube/entities/world';

import { offsetOf, VERTEX_WORDS } from './vertex';

/**
 * What a face takes from the room it faces into: where that room stands in
 * the eye's frame, and the room's own word, flags, and place on its floor and
 * in its suite as the shader reads them.
 */
export type RoomLook = Placed &
  Seeded & {
    flags: number;
    cell: number;
  };

/** One floor's run of vertices in a buffer: `count` of them from `firstVertex`. */
export type FloorRange = Floored & { firstVertex: number; count: number };

/** A vertex buffer, and which run of it belongs to which floor. */
export type Scenery = { data: ArrayBuffer; ranges: readonly FloorRange[] };

/** The floors any of `sceneries` has a face on. */
export const floorsIn = (sceneries: readonly Scenery[]): number[] => [
  ...new Set(sceneries.flatMap(({ ranges }) => ranges.map(({ n }) => n))),
];

/**
 * Each corner's place across the picture its face shows the whole of: a facet's
 * corners start at the bottom left of what is drawn on it, and a texture's rows
 * run top down.
 */
const TEX = [
  [0, 1],
  [1, 1],
  [1, 0],
  [0, 0],
] as const;

/** Each quad's corners in the order of its two triangles. */
const FAN = [0, 1, 2, 0, 2, 3] as const;

const AT = {
  position: offsetOf('position'),
  normal: offsetOf('normal'),
  local: offsetOf('local'),
  tex: offsetOf('tex'),
  kind: offsetOf('kind'),
  seed: offsetOf('seed'),
  flags: offsetOf('flags'),
  paint: offsetOf('paint'),
  cell: offsetOf('cell'),
};

/**
 * The vertex buffer for `quads`, two triangles each, floor by floor from the
 * top: a floor is drawn by its own shader, so its quads are one run, in the
 * order they were given. The one place the world's doubles narrow to float32.
 */
export function pack(
  quads: readonly Quad[],
  lookOf: (room: Room) => RoomLook,
): Scenery {
  const sorted = quads.toSorted((a, b) => a.room.n - b.room.n);
  const data = new ArrayBuffer(sorted.length * FAN.length * VERTEX_WORDS * 4);
  const floats = new Float32Array(data);
  const words = new Uint32Array(data);
  const ranges: FloorRange[] = [];
  let at = 0;
  for (const quad of sorted) {
    const { corners, normal, normals, printed, room, surface, paint } = quad;
    const { origin, roomSide: side, seed, flags, cell } = lookOf(room);
    const kind = SURFACES.indexOf(surface);
    const range = ranges.at(-1);
    const { n } = room;
    if (range?.n === n) range.count += FAN.length;
    else ranges.push({ n, firstVertex: at / VERTEX_WORDS, count: FAN.length });
    for (const corner of FAN) {
      const [x, y, z] = corners[corner];
<<<<<<< HEAD
      floats.set([x, y, z], at + AT.position);
      floats.set(normals?.[corner] ?? normal, at + AT.normal);
      floats.set(
        [
          (x - origin[0]) / side,
          (y - origin[1]) / side,
          (z - origin[2]) / side,
        ],
        at + AT.local,
      );
      floats.set(printed?.[corner] ?? TEX[corner], at + AT.tex);
=======
      const [nx, ny, nz] = normals?.[corner] ?? normal;
      const [u, v] = TEX[corner];
      // Word by word: a list made for each field costs more than all the rest,
      // on every frame something moves.
      floats[at + AT.position] = x;
      floats[at + AT.position + 1] = y;
      floats[at + AT.position + 2] = z;
      floats[at + AT.normal] = nx;
      floats[at + AT.normal + 1] = ny;
      floats[at + AT.normal + 2] = nz;
      floats[at + AT.local] = (x - origin[0]) / side;
      floats[at + AT.local + 1] = (y - origin[1]) / side;
      floats[at + AT.local + 2] = (z - origin[2]) / side;
      floats[at + AT.tex] = u;
      floats[at + AT.tex + 1] = v;
>>>>>>> origin/claude/cube-keeping-8EhGS
      words[at + AT.kind] = kind;
      words[at + AT.seed] = seed;
      words[at + AT.flags] = flags;
      words[at + AT.paint] = paint ?? 0;
      words[at + AT.cell] = cell;
      at += VERTEX_WORDS;
    }
  }
  return { data, ranges };
}
