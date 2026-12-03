import { assemble } from '@/gpu/shared/shader';

import { type Layer, pipelinesBy, type Stage } from '@/island/shared/frame';
import { type CubeCell, FACES, type Vec3 } from '@/island/shared/globe';
import { cubeTileId } from '@/island/entities/terrain';

import { LAND_VERTEX, packTile } from '../../../lib/pack-tile';
import { indicesOutside } from '../../../model/piece-indices';
import {
  finerWithin,
  latticeTriangles,
  spotsUnder,
} from '../../../model/tree-canopy';
import { STAND_IN_PUSH } from '../../tile-store';
import type { TileLodge } from '../tile-tenants';
import { CANOPY } from './canopy.shader.generated';

const FLOAT = Float32Array.BYTES_PER_ELEMENT;

/** Floats a piece carries each frame, as `CanopyVertex` reads them: `piece`, `lattice`, `face`. */
const PIECE_FLOATS = 12;
/** Pieces the piece buffer opens with room for; it doubles when a frame draws more. */
const PIECES_AT_FIRST = 128;

/** Metres from the eye past which no tile's canopy is drawn: a crown is far under a pixel there. */
const REACH = 9000;

/** Cuts a tile keeps at once: the ones its last few sets of finer neighbours left. */
const CUTS_KEPT = 6;

/** Metres a tile of `level` is across, at most: a face spans a quarter of the planet's girth. */
const tileSpan = (level: number) => 10_100_000 / 2 ** level;

type Indexed = { readonly indices: GPUBuffer; readonly count: number };

/** A tile's forest on the GPU: the land's vertices again, and its lattice's triangles. */
type Canopy = {
  readonly grid: number;
  readonly vertices: GPUBuffer;
  readonly lattice: Uint32Array;
  readonly whole: Indexed;
  /** The lattice less each set of finer tiles it stood in under, by the set's ids. */
  readonly cuts: Map<string, Indexed>;
};

type Held = { readonly key: CubeCell; readonly canopy: Canopy | null };

type Shown = {
  readonly key: CubeCell;
  readonly canopy: Canopy;
  readonly drawn: Indexed;
  readonly offset: Vec3;
  readonly behind: number;
};

/**
 * The forest's canopy from afar, a tenant of the land's tiles: each tile with
 * forest on it keeps the land's vertices and is drawn as one shell over them
 * (`canopy.wgsl`). A tile standing in under finer ones is drawn less the
 * ground they cover, as the land is.
 */
export function canopyLayerOn(stage: Stage, tiles: TileLodge): Layer {
  const { device, counts, frameLayout } = stage;
  let shown: Shown[] = [];

  const bufferOf = (
    label: string,
    usage: GPUBufferUsageFlags,
    data: ArrayBuffer | Uint32Array,
  ): GPUBuffer => {
    const buffer = device.createBuffer({
      label,
      usage,
      size: data.byteLength,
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

  const indexed = (label: string, data: Uint32Array): Indexed => ({
    indices: bufferOf(label, GPUBufferUsage.INDEX, data),
    count: data.length,
  });

  /** `canopy` less the tiles `except` inside `key`, kept for the next frame that asks. */
  const cutOf = (
    canopy: Canopy,
    key: CubeCell,
    except: readonly CubeCell[],
  ) => {
    const { cuts, lattice, grid } = canopy;
    const id = except.map((finer) => cubeTileId(finer)).join(' ');
    const known = cuts.get(id);
    if (known !== undefined) return known;
    if (cuts.size >= CUTS_KEPT) {
      for (const { indices } of cuts.values()) indices.destroy();
      cuts.clear();
    }
    const cut = indexed(
      `canopy ${cubeTileId(key)} cut`,
      indicesOutside(lattice, grid, key, except),
    );
    cuts.set(id, cut);
    return cut;
  };

  tiles.lodge<Held>({
    make: (tile) => {
      const { key, land, cover } = tile;
      const wooded = cover?.some((share) => share > 0) ?? false;
      const packed = wooded ? packTile(tile) : null;
      if (land === null || packed === null) return { key, canopy: null };
      const id = cubeTileId(key);
      const { grid, indices } = land;
      const lattice = latticeTriangles(indices, grid);
      return {
        key,
        canopy: {
          grid,
          vertices: bufferOf(`canopy ${id}`, GPUBufferUsage.VERTEX, packed),
          lattice,
          whole: indexed(`canopy ${id} indices`, lattice),
          cuts: new Map(),
        },
      };
    },
    free: ({ canopy }) => {
      if (canopy === null) return;
      canopy.vertices.destroy();
      canopy.whole.indices.destroy();
      for (const { indices } of canopy.cuts.values()) indices.destroy();
    },
    show: (pieces) => {
      const keys = pieces.map(({ held }) => held.key);
      shown = pieces.flatMap(({ held: { key, canopy }, offset, standsIn }) => {
        if (
          canopy === null ||
          Math.hypot(...offset) - tileSpan(key.level) > REACH
        ) {
          return [];
        }
        const drawn = standsIn
          ? cutOf(canopy, key, finerWithin(key, keys))
          : canopy.whole;
        if (drawn.count === 0) return [];
        const behind = standsIn ? 1 / (1 + STAND_IN_PUSH) : 1;
        return [{ key, canopy, drawn, offset, behind }];
      });
    },
  });

  const compiled = device.createShaderModule({
    label: 'canopy',
    code: assemble([CANOPY]),
  });
  // A crown's face lies under the shell, at a depth of its own, so a pass
  // that keeps depth alone still runs a fragment.
  const pipelineIn = pipelinesBy(({ format, depthFormat, samples }) =>
    device.createRenderPipeline({
      label: 'canopy',
      layout: device.createPipelineLayout({ bindGroupLayouts: [frameLayout] }),
      vertex: {
        module: compiled,
        entryPoint: 'canopyVertex',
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
            arrayStride: PIECE_FLOATS * FLOAT,
            stepMode: 'instance',
            attributes: [
              { shaderLocation: 4, offset: 0, format: 'float32x4' },
              { shaderLocation: 5, offset: 4 * FLOAT, format: 'float32x4' },
              { shaderLocation: 6, offset: 8 * FLOAT, format: 'float32x4' },
            ],
          },
        ],
      },
      fragment:
        format === null
          ? { module: compiled, entryPoint: 'canopyDepth', targets: [] }
          : {
              module: compiled,
              entryPoint: 'canopyFragment',
              targets: [{ format }],
            },
      // The shell is seen from under its own height too.
      primitive: { topology: 'triangle-list', cullMode: 'none' },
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
      label: 'canopy pieces',
      size: data.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });
  let pieces = piecesBuffer();

  return {
    prepare: () => {
      if (shown.length === 0) return;
      if (shown.length > room) {
        while (shown.length > room) room *= 2;
        data = new Float32Array(room * PIECE_FLOATS);
        pieces.destroy();
        pieces = piecesBuffer();
      }
      for (const [index, { key, canopy, offset, behind }] of shown.entries()) {
        const { origin, step } = spotsUnder(key, canopy.grid);
        data.set(
          [
            ...offset,
            behind,
            canopy.grid,
            step,
            ...origin,
            FACES.indexOf(key.face),
          ],
          index * PIECE_FLOATS,
        );
      }
      const floats = shown.length * PIECE_FLOATS;
      device.queue.writeBuffer(pieces, 0, data, 0, floats);
      counts.uploads += 1;
      counts.uploadBytes += floats * FLOAT;
    },
    draw: (pass, _view, into) => {
      if (shown.length === 0) return;
      pass.setPipeline(pipelineIn(into));
      pass.setVertexBuffer(1, pieces);
      for (const [index, { canopy, drawn }] of shown.entries()) {
        pass.setVertexBuffer(0, canopy.vertices);
        pass.setIndexBuffer(drawn.indices, 'uint32');
        pass.drawIndexed(drawn.count, 1, 0, 0, index);
      }
      counts.draws += shown.length;
    },
    dispose: () => {
      pieces.destroy();
      shown = [];
    },
  };
}
