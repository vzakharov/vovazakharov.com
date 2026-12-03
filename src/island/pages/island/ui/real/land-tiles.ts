import { assemble } from '@/gpu/shared/shader';

import {
  type LayerMaker,
  pipelinesBy,
  type Stage,
} from '@/island/shared/frame';
import type { Vec3 } from '@/island/shared/globe';
import { cubeTileId } from '@/island/entities/terrain';

import { anchorOf, LAND_OCTAVES } from '../../lib/land-octaves';
import { LAND_VERTEX, packTile } from '../../lib/pack-tile';
import { indicesOutside } from '../../model/piece-indices';
import { type Built, STAND_IN_PUSH, type TileSurfaces } from '../tile-store';
import { LAND_LAYER } from './land-layer.shader.generated';

/** Floats a piece carries to the GPU each frame: its offset and its depth's scale. */
const PIECE_FLOATS = 4;
/** Pieces the piece buffer opens with room for; it doubles when a frame draws more. */
const PIECES_AT_FIRST = 256;

/** The land's own block, as `LandBlock` lays it out: the world's shift, then an anchor an octave. */
const LAND_BLOCK_FLOATS = 4 * (1 + LAND_OCTAVES.length);

type Indexed = {
  readonly indices: GPUBuffer;
  readonly count: number;
  readonly format: GPUIndexFormat;
};

type Vertexed = { readonly vertices: GPUBuffer };

/** A tile's land on the GPU, and the mesh its cuts are indexed from. */
type LandSurface = Indexed & Vertexed & Built;

type Shown = Vertexed & {
  readonly drawn: Indexed;
  readonly piece: readonly [number, number, number, number];
};

/**
 * The land's tiles on the GPU and the layer that draws them: `surfaces` for
 * the scene's tile store, usable once `layer` has been built on a stage. A
 * tile wholly under the sea makes no surface, the sea being a layer of its
 * own. `shift` is the whole cells the world shifts the land's noise by, read
 * each frame.
 */
export function landTiles(shift: () => Vec3): {
  readonly surfaces: TileSurfaces<LandSurface | null, Indexed | null>;
  readonly layer: LayerMaker;
} {
  let stage: Stage | null = null;
  let shown: Shown[] = [];

  const onStage = (): Stage => {
    if (stage === null) throw new Error('land tiles: no stage yet');
    return stage;
  };

  /** A buffer holding `data`, written as it is made. */
  const bufferOf = (
    label: string,
    usage: GPUBufferUsageFlags,
    data: ArrayBuffer | Uint16Array | Uint32Array,
  ): GPUBuffer => {
    const { device, counts } = onStage();
    const buffer = device.createBuffer({
      label,
      usage,
      // A buffer mapped as it is made is a whole number of words long.
      size: Math.ceil(data.byteLength / 4) * 4,
      mappedAtCreation: true,
    });
    const bytes =
      data instanceof ArrayBuffer
        ? new Uint8Array(data)
        : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    new Uint8Array(buffer.getMappedRange()).set(bytes);
    buffer.unmap();
    counts.uploads += 1;
    counts.uploadBytes += data.byteLength;
    return buffer;
  };

  const indexed = (
    label: string,
    data: Uint16Array | Uint32Array,
  ): Indexed => ({
    indices: bufferOf(label, GPUBufferUsage.INDEX, data),
    count: data.length,
    format: data instanceof Uint16Array ? 'uint16' : 'uint32',
  });

  const surfaces: TileSurfaces<LandSurface | null, Indexed | null> = {
    make: (tile) => {
      const packed = packTile(tile);
      if (packed === null || tile.land === null) return null;
      const id = cubeTileId(tile.key);
      return {
        ...indexed(`land ${id} indices`, tile.land.indices),
        vertices: bufferOf(`land ${id}`, GPUBufferUsage.VERTEX, packed),
        built: tile.land,
      };
    },
    cut: (whole, key, except) =>
      whole === null
        ? null
        : indexed(
            `land ${cubeTileId(key)} cut`,
            indicesOutside(whole.built.indices, whole.built.grid, key, except),
          ),
    free: (whole) => {
      whole?.vertices.destroy();
      whole?.indices.destroy();
    },
    freeCut: (part) => {
      part?.indices.destroy();
    },
    show: (pieces) => {
      shown = pieces.flatMap(({ whole, cut, offset }) => {
        if (whole === null) return [];
        const { vertices } = whole;
        const behind = cut === null ? 1 : 1 / (1 + STAND_IN_PUSH);
        return [
          {
            vertices,
            drawn: cut ?? whole,
            piece: [...offset, behind] as const,
          },
        ];
      });
    },
  };

  const layer: LayerMaker = (made) => {
    stage = made;
    const { device, counts, frameLayout, airLayout } = made;
    const compiled = device.createShaderModule({
      label: 'land',
      code: assemble([LAND_LAYER]),
    });
    const landLayout = device.createBindGroupLayout({
      label: 'land',
      entries: [
        {
          binding: 0,
          visibility: GPUShaderStage.FRAGMENT,
          buffer: { type: 'uniform' },
        },
      ],
    });
    const block = new Float32Array(LAND_BLOCK_FLOATS);
    const blockBuffer = device.createBuffer({
      label: 'land block',
      size: block.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const landGroup = device.createBindGroup({
      label: 'land',
      layout: landLayout,
      entries: [{ binding: 0, resource: { buffer: blockBuffer } }],
    });
    // A pass that keeps depth alone draws the same vertices with no fragment.
    const pipelineIn = pipelinesBy(({ format, depthFormat, samples }) =>
      device.createRenderPipeline({
        label: 'land',
        layout: device.createPipelineLayout({
          bindGroupLayouts: [frameLayout, landLayout, airLayout],
        }),
        vertex: {
          module: compiled,
          entryPoint: 'landVertex',
          buffers: [
            {
              arrayStride: LAND_VERTEX.bytes,
              attributes: [
                {
                  shaderLocation: 0,
                  offset: LAND_VERTEX.position,
                  format: 'float32x3',
                },
                {
                  shaderLocation: 1,
                  offset: LAND_VERTEX.level,
                  format: 'float32',
                },
                {
                  shaderLocation: 2,
                  offset: LAND_VERTEX.normal,
                  format: 'snorm16x4',
                },
                {
                  shaderLocation: 3,
                  offset: LAND_VERTEX.cover,
                  format: 'unorm8x4',
                },
              ],
            },
            {
              arrayStride: PIECE_FLOATS * Float32Array.BYTES_PER_ELEMENT,
              stepMode: 'instance',
              attributes: [
                { shaderLocation: 4, offset: 0, format: 'float32x4' },
              ],
            },
          ],
        },
        fragment:
          format === null
            ? undefined
            : {
                module: compiled,
                entryPoint: 'landFragment',
                // Alpha is the shore's coverage alone, spent before the target.
                targets: [
                  {
                    format,
                    writeMask: GPUColorWrite.ALL & ~GPUColorWrite.ALPHA,
                  },
                ],
              },
        primitive: {
          topology: 'triangle-list',
          frontFace: 'ccw',
          cullMode: 'back',
        },
        depthStencil: {
          format: depthFormat,
          depthWriteEnabled: true,
          depthCompare: 'greater',
        },
        multisample: {
          count: samples,
          alphaToCoverageEnabled: format !== null && samples > 1,
        },
      }),
    );

    let room = PIECES_AT_FIRST;
    let data = new Float32Array(room * PIECE_FLOATS);
    const piecesBuffer = () =>
      device.createBuffer({
        label: 'land pieces',
        size: data.byteLength,
        usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      });
    let pieces = piecesBuffer();

    return {
      prepare: ({ eye }) => {
        if (shown.length === 0) return;
        block.set(shift(), 0);
        for (const [index, octave] of LAND_OCTAVES.entries()) {
          block.set(anchorOf(eye, octave), 4 * (1 + index));
        }
        device.queue.writeBuffer(blockBuffer, 0, block);
        counts.uploads += 1;
        counts.uploadBytes += block.byteLength;
        if (shown.length > room) {
          while (shown.length > room) room *= 2;
          data = new Float32Array(room * PIECE_FLOATS);
          pieces.destroy();
          pieces = piecesBuffer();
        }
        for (const [index, { piece }] of shown.entries()) {
          data.set(piece, index * PIECE_FLOATS);
        }
        const floats = shown.length * PIECE_FLOATS;
        device.queue.writeBuffer(pieces, 0, data, 0, floats);
        counts.uploads += 1;
        counts.uploadBytes += floats * Float32Array.BYTES_PER_ELEMENT;
      },
      draw: (pass, _view, into) => {
        if (shown.length === 0) return;
        pass.setPipeline(pipelineIn(into));
        pass.setBindGroup(1, landGroup);
        pass.setVertexBuffer(1, pieces);
        for (const [index, { vertices, drawn }] of shown.entries()) {
          pass.setVertexBuffer(0, vertices);
          pass.setIndexBuffer(drawn.indices, drawn.format);
          pass.drawIndexed(drawn.count, 1, 0, 0, index);
        }
        counts.draws += shown.length;
      },
      dispose: () => {
        pieces.destroy();
        blockBuffer.destroy();
        stage = null;
      },
    };
  };

  return { surfaces, layer };
}
