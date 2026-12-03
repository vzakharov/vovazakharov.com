import type { Stage } from '@/island/shared/frame';
import { cubeTileId } from '@/island/entities/terrain';

import type { FilledTile } from '../../../lib/tile-protocol';
import { STAND_IN_PUSH } from '../../tile-store';
import type { TileTenant } from '../tile-tenants';

/** Floats a sheet's vertex carries: its place about the tile's centre, and the ground's height under it. */
const VERTEX_FLOATS = 4;
/** Floats a piece carries to the GPU each frame: its offset and its depth's scale. */
const PIECE_FLOATS = 4;
/** Pieces the piece buffer opens with room for; it doubles when a frame draws more. */
const PIECES_AT_FIRST = 256;

/** A tile's sheet of water on the GPU. */
type Sheet = {
  readonly vertices: GPUBuffer;
  readonly indices: GPUBuffer;
  readonly count: number;
  readonly format: GPUIndexFormat;
};

/** A tile's sea as one vertex buffer; none for a tile with no water on it. */
function packSheet({ sea, floor }: FilledTile): Float32Array | null {
  if (sea === null || floor === null) return null;
  const packed = new Float32Array(floor.length * VERTEX_FLOATS);
  for (const [vertex, bed] of floor.entries()) {
    packed.set(
      sea.positions.subarray(vertex * 3, vertex * 3 + 3),
      vertex * VERTEX_FLOATS,
    );
    packed[vertex * VERTEX_FLOATS + 3] = bed;
  }
  return packed;
}

/**
 * The sea's sheets over the tiles: `tenant` keeps one for each tile in hand
 * that has water on it, and `draw` lays those a frame shows, in a pass whose
 * pipeline and groups are already set, the whole tiles before the stand-ins
 * they hide.
 */
export function tileSea({ device, counts, scene }: Stage) {
  let shown: Sheet[] = [];
  let room = PIECES_AT_FIRST;
  let data = new Float32Array(room * PIECE_FLOATS);
  const piecesBuffer = () =>
    device.createBuffer({
      label: 'sea pieces',
      size: data.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });
  let pieces = piecesBuffer();

  const bufferOf = (
    label: string,
    usage: GPUBufferUsageFlags,
    source: Float32Array | Uint16Array | Uint32Array,
  ): GPUBuffer => {
    const buffer = device.createBuffer({
      label,
      usage: usage | GPUBufferUsage.COPY_DST,
      // A buffer is written a whole number of words at a time.
      size: Math.ceil(source.byteLength / 4) * 4,
    });
    const words = new Uint8Array(buffer.size);
    words.set(
      new Uint8Array(source.buffer, source.byteOffset, source.byteLength),
    );
    device.queue.writeBuffer(buffer, 0, words);
    counts.uploads += 1;
    counts.uploadBytes += source.byteLength;
    return buffer;
  };

  const tenant: TileTenant<Sheet | null> = {
    make: (tile) => {
      const packed = packSheet(tile);
      if (packed === null || tile.sea === null) return null;
      const id = cubeTileId(tile.key);
      const { indices } = tile.sea;
      return {
        vertices: bufferOf(`sea ${id}`, GPUBufferUsage.VERTEX, packed),
        indices: bufferOf(`sea ${id} indices`, GPUBufferUsage.INDEX, indices),
        count: indices.length,
        format: indices instanceof Uint16Array ? 'uint16' : 'uint32',
      };
    },
    free: (sheet) => {
      sheet?.vertices.destroy();
      sheet?.indices.destroy();
    },
    show: (placed) => {
      const wet = placed
        .flatMap(({ held, offset, standsIn }) =>
          held === null ? [] : [{ held, offset, standsIn }],
        )
        .toSorted((a, b) => Number(a.standsIn) - Number(b.standsIn));
      if (wet.length > room) {
        while (wet.length > room) room *= 2;
        data = new Float32Array(room * PIECE_FLOATS);
        pieces.destroy();
        pieces = piecesBuffer();
      }
      for (const [index, { offset, standsIn }] of wet.entries()) {
        data.set(
          [...offset, standsIn ? 1 / (1 + STAND_IN_PUSH) : 1],
          index * PIECE_FLOATS,
        );
      }
      shown = wet.map(({ held }) => held);
    },
  };

  return {
    tenant,
    /** Sends the frame's pieces to the GPU. */
    prepare: () => {
      if (shown.length === 0) return;
      const floats = shown.length * PIECE_FLOATS;
      device.queue.writeBuffer(pieces, 0, data, 0, floats);
      counts.uploads += 1;
      counts.uploadBytes += floats * Float32Array.BYTES_PER_ELEMENT;
    },
    draw: (pass: GPURenderPassEncoder, into: Stage['scene']) => {
      if (into !== scene || shown.length === 0) return;
      pass.setVertexBuffer(1, pieces);
      for (const [index, sheet] of shown.entries()) {
        pass.setVertexBuffer(0, sheet.vertices);
        pass.setIndexBuffer(sheet.indices, sheet.format);
        pass.drawIndexed(sheet.count, 1, 0, 0, index);
      }
      counts.draws += shown.length;
    },
    dispose: () => {
      pieces.destroy();
    },
  };
}

/** The vertex buffers a pipeline drawing the sea's sheets reads. */
export const SHEET_BUFFERS: GPUVertexBufferLayout[] = [
  {
    arrayStride: VERTEX_FLOATS * Float32Array.BYTES_PER_ELEMENT,
    attributes: [
      { shaderLocation: 0, offset: 0, format: 'float32x3' },
      {
        shaderLocation: 1,
        offset: 3 * Float32Array.BYTES_PER_ELEMENT,
        format: 'float32',
      },
    ],
  },
  {
    arrayStride: PIECE_FLOATS * Float32Array.BYTES_PER_ELEMENT,
    stepMode: 'instance',
    attributes: [{ shaderLocation: 2, offset: 0, format: 'float32x4' }],
  },
];
