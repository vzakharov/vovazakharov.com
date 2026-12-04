import { cubeTileId } from '@/island/entities/terrain';

import { colourHeights } from './colour-heights';
import type { FilledTile } from './tile-protocol';

/**
 * A land vertex as the GPU holds it, in bytes from its start: the position
 * about the tile's centre and the height it is coloured by as float32s, the
 * normal as signed 16-bit shares of one, and the forest cover, sand and bare
 * shore rock under it as bytes of 255.
 */
export const LAND_VERTEX = {
  bytes: 28,
  position: 0,
  level: 12,
  normal: 16,
  cover: 24,
} as const;

const FLOATS = LAND_VERTEX.bytes / Float32Array.BYTES_PER_ELEMENT;
const SHORTS = LAND_VERTEX.bytes / Int16Array.BYTES_PER_ELEMENT;

/** `share` of one as the nearest of `steps` whole steps. */
const stepped = (share: number, steps: number) =>
  Math.round(Math.min(1, Math.max(-1, share)) * steps);

/**
 * The land of `tile` as one vertex buffer in `LAND_VERTEX`'s layout, skirt
 * included; none for a tile wholly under the sea.
 */
export function packTile(tile: FilledTile): ArrayBuffer | null {
  const { key, land, cover, sand, rocky } = tile;
  if (land === null) return null;
  if (cover === null || sand === null || rocky === null) {
    throw new Error(`tile ${cubeTileId(key)}: land with no cover`);
  }
  const levels = colourHeights(land.heights, land.grid);
  const count = levels.length;
  const packed = new ArrayBuffer(count * LAND_VERTEX.bytes);
  const floats = new Float32Array(packed);
  const shorts = new Int16Array(packed);
  const bytes = new Uint8Array(packed);
  const { positions, normals } = land;
  for (let vertex = 0; vertex < count; vertex++) {
    const float = vertex * FLOATS;
    const short = vertex * SHORTS + LAND_VERTEX.normal / 2;
    const byte = vertex * LAND_VERTEX.bytes + LAND_VERTEX.cover;
    for (let axis = 0; axis < 3; axis++) {
      floats[float + axis] = positions[vertex * 3 + axis] ?? 0;
      shorts[short + axis] = stepped(normals[vertex * 3 + axis] ?? 0, 32_767);
    }
    floats[float + LAND_VERTEX.level / 4] = levels[vertex] ?? 0;
    bytes[byte] = stepped(cover[vertex] ?? 0, 255);
    bytes[byte + 1] = stepped(sand[vertex] ?? 0, 255);
    bytes[byte + 2] = stepped(rocky[vertex] ?? 0, 255);
  }
  return packed;
}
