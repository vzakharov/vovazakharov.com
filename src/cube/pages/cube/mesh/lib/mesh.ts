import type { Counted, Seeded } from '@/kernel/shared/typings';

import { finished, type Stepped } from '@/arcade/shared/steps';

import { SURFACES } from '@/cube/shared/lib/surface';
import type { WallWords } from '@/cube/entities/theme';
import type { Dressed, Placed, Quad, Room, Worn } from '@/cube/entities/world';

import { offsetOf, VERTEX_WORDS } from './vertex';

/**
 * What a face takes from the room it faces into: where that room stands in
 * the eye's frame, what it is dressed as, and the room's own word, flags,
 * walls, and place on its floor and in its suite as the shader reads them.
 */
export type RoomLook = Placed &
  Seeded &
  Dressed &
  WallWords & {
    flags: number;
    cell: number;
  };

/** The run of vertices in a buffer that is one floor's rooms of one dress: `count` of them from `firstVertex`. */
export type FloorRange = Worn & Counted & { firstVertex: number };

/** A vertex buffer, and which run of it belongs to which floor and dress. */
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
  walls: offsetOf('walls'),
  around: offsetOf('around'),
  paint: offsetOf('paint'),
  cell: offsetOf('cell'),
};

/** How many quads are packed between two places the packing may be left at, and how many have their rooms looked up, each room being most of a tenth of a millisecond the first time. */
const PACKED_AT_ONCE = 2 ** 8;
const LOOKED_AT_ONCE = 2 ** 4;

/**
 * The vertex buffer for `quads`, two triangles each, floor by floor from the
 * top and dress by dress: each dress is drawn by its own shader, so its quads
 * are one run, in the order they were given. The one place the world's doubles
 * narrow to float32.
 */
export function* packing(
  quads: readonly Quad[],
  lookOf: (room: Room) => RoomLook,
): Stepped<Scenery> {
  const looked: Array<{ quad: Quad; look: RoomLook }> = [];
  for (const [nth, quad] of quads.entries()) {
    if (nth % LOOKED_AT_ONCE === LOOKED_AT_ONCE - 1) yield;
    looked.push({ quad, look: lookOf(quad.room) });
  }
  const sorted = looked.toSorted(
    (a, b) => a.quad.room.n - b.quad.room.n || a.look.dress - b.look.dress,
  );
  yield;
  const data = new ArrayBuffer(sorted.length * FAN.length * VERTEX_WORDS * 4);
  const floats = new Float32Array(data);
  const words = new Uint32Array(data);
  const ranges: FloorRange[] = [];
  let at = 0;
  for (const [nth, { quad, look }] of sorted.entries()) {
    if (nth % PACKED_AT_ONCE === PACKED_AT_ONCE - 1) yield;
    const { corners, normal, normals, printed, room, surface, paint } = quad;
    const {
      origin,
      roomSide: side,
      seed,
      flags,
      wallBits,
      slantBits,
      cell,
      dress,
    } = look;
    const kind = SURFACES.indexOf(surface);
    const range = ranges.at(-1);
    const { n } = room;
    if (range?.n === n && range.dress === dress) range.count += FAN.length;
    else {
      const firstVertex = at / VERTEX_WORDS;
      ranges.push({ n, dress, firstVertex, count: FAN.length });
    }
    for (const corner of FAN) {
      const [x, y, z] = corners[corner];
      const [nx, ny, nz] = normals?.[corner] ?? normal;
      const [u, v] = printed?.[corner] ?? TEX[corner];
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
      words[at + AT.kind] = kind;
      words[at + AT.seed] = seed;
      words[at + AT.flags] = flags;
      words[at + AT.walls] = wallBits;
      words[at + AT.around] = slantBits;
      words[at + AT.paint] = paint ?? 0;
      words[at + AT.cell] = cell;
      at += VERTEX_WORDS;
    }
  }
  return { data, ranges };
}

/** All of `packing` at once. */
export const pack = (
  quads: readonly Quad[],
  lookOf: (room: Room) => RoomLook,
): Scenery => finished(packing(quads, lookOf));
