import { assemble } from '@/gpu/shared/shader';

import { type Layer, pipelinesBy, type Stage } from '@/island/shared/frame';
import type { RiverNetwork } from '@/island/entities/terrain';

import type { TileLodge } from '../tile-tenants';
import { LAKE_FLOATS, lakeSheets } from './lake-sheets';
import { RIBBON_FLOATS, riverRibbons } from './river-ribbons';
import { type ShownTile, standInCover } from './river-stand-ins';
import { RIVERS } from './rivers.shader.generated';

const FLOAT = Float32Array.BYTES_PER_ELEMENT;

/** Words of the layer's block, as `Rivers` reads them. */
const BLOCK_WORDS = 12;

/**
 * The world's rivers and lakes seen from the air: every river of `rivers()`
 * in one buffer and every lake in another, made when the network first shows
 * or changes, and drawn in a call each over the land, tested against its
 * depth. Each frame writes the layer's block and the stand-ins `lodge` shows
 * it.
 */
export function riversLayerOn(
  stage: Stage,
  rivers: () => RiverNetwork | null,
  lodge: TileLodge['lodge'],
): Layer {
  const { device, counts, frameLayout, airLayout, reflectionLayout } = stage;
  const compiled = device.createShaderModule({
    label: 'rivers',
    code: assemble([RIVERS]),
  });
  const ownLayout = device.createBindGroupLayout({
    label: 'rivers',
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
        buffer: { type: 'uniform' },
      },
      {
        binding: 1,
        visibility: GPUShaderStage.FRAGMENT,
        buffer: { type: 'read-only-storage' },
      },
    ],
  });
  const block = device.createBuffer({
    label: 'rivers',
    size: BLOCK_WORDS * FLOAT,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  let shown: readonly ShownTile[] = [];
  lodge<ShownTile['key']>({
    make: ({ key }) => key,
    show: (pieces) => {
      shown = pieces.map(({ held, standsIn }) => ({ key: held, standsIn }));
    },
  });
  let planes: GPUBuffer | null = null;
  let ownGroup: GPUBindGroup | null = null;
  /** The stand-ins' buffer, grown to hold `bytes` and bound with the block. */
  const planesFor = (bytes: number): GPUBuffer => {
    if (planes !== null && planes.size >= bytes) return planes;
    planes?.destroy();
    const made = device.createBuffer({
      label: 'river stand-ins',
      size: Math.max(bytes, 256),
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    planes = made;
    ownGroup = device.createBindGroup({
      label: 'rivers',
      layout: ownLayout,
      entries: [
        { binding: 0, resource: { buffer: block } },
        { binding: 1, resource: { buffer: made } },
      ],
    });
    return made;
  };
  /** The water's pipelines, drawn from `vertexEntry`'s vertices laid out as `attributes`. */
  const waterPipelines = (
    vertexEntry: string,
    fragmentEntry: string,
    floats: number,
    attributes: GPUVertexAttribute[],
  ) =>
    pipelinesBy(({ format, depthFormat, samples }) =>
      device.createRenderPipeline({
        label: vertexEntry,
        layout: device.createPipelineLayout({
          bindGroupLayouts: [
            frameLayout,
            ownLayout,
            airLayout,
            reflectionLayout,
          ],
        }),
        vertex: {
          module: compiled,
          entryPoint: vertexEntry,
          buffers: [{ arrayStride: floats * FLOAT, attributes }],
        },
        fragment: {
          module: compiled,
          entryPoint: fragmentEntry,
          targets:
            format === null
              ? []
              : [
                  {
                    format,
                    blend: {
                      color: {
                        srcFactor: 'src-alpha',
                        dstFactor: 'one-minus-src-alpha',
                      },
                      alpha: { srcFactor: 'zero', dstFactor: 'one' },
                    },
                  },
                ],
        },
        // A ribbon is seen from either side of its winding.
        primitive: { topology: 'triangle-list', cullMode: 'none' },
        // Water keeps its depth, so a pixel two ribbons cover is blended once:
        // by the greater river, which `riverRibbons` draws first, the lesser
        // arrival lying just under it.
        depthStencil: {
          format: depthFormat,
          depthWriteEnabled: true,
          depthCompare: 'greater',
        },
        multisample: { count: samples },
      }),
    );
  const pipelineIn = waterPipelines(
    'riverVertex',
    'riverFragment',
    RIBBON_FLOATS,
    [
      { shaderLocation: 0, offset: 0, format: 'float32x3' },
      { shaderLocation: 1, offset: 3 * FLOAT, format: 'float32x3' },
      { shaderLocation: 2, offset: 6 * FLOAT, format: 'float32x4' },
      { shaderLocation: 3, offset: 10 * FLOAT, format: 'float32' },
      { shaderLocation: 4, offset: 11 * FLOAT, format: 'float32' },
      { shaderLocation: 5, offset: 12 * FLOAT, format: 'float32' },
      { shaderLocation: 6, offset: 13 * FLOAT, format: 'float32x2' },
    ],
  );
  const lakePipelineIn = waterPipelines(
    'lakeVertex',
    'lakeFragment',
    LAKE_FLOATS,
    [
      { shaderLocation: 0, offset: 0, format: 'float32x3' },
      { shaderLocation: 1, offset: 3 * FLOAT, format: 'float32x3' },
      { shaderLocation: 2, offset: 6 * FLOAT, format: 'float32' },
      { shaderLocation: 3, offset: 7 * FLOAT, format: 'float32' },
      { shaderLocation: 4, offset: 8 * FLOAT, format: 'float32' },
    ],
  );

  const bufferOf = (
    label: string,
    usage: GPUBufferUsageFlags,
    data: Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>,
  ): GPUBuffer => {
    const buffer = device.createBuffer({
      label,
      usage: usage | GPUBufferUsage.COPY_DST,
      size: Math.max(4, data.byteLength),
    });
    device.queue.writeBuffer(buffer, 0, data);
    counts.uploads += 1;
    counts.uploadBytes += data.byteLength;
    return buffer;
  };

  /** A mesh on the GPU. */
  const meshOf = (
    label: string,
    { vertices, indices }: ReturnType<typeof riverRibbons>,
  ) => ({
    vertices: bufferOf(label, GPUBufferUsage.VERTEX, vertices),
    indices: bufferOf(`${label} indices`, GPUBufferUsage.INDEX, indices),
    count: indices.length,
  });
  /** A network's ribbons and lakes on the GPU. */
  const uploaded = (of: RiverNetwork) => ({
    of,
    ribbons: meshOf('rivers', riverRibbons(of)),
    lakes: meshOf('lakes', lakeSheets(of)),
  });
  let drawn: ReturnType<typeof uploaded> | null = null;
  const free = () => {
    for (const mesh of [drawn?.ribbons, drawn?.lakes]) {
      mesh?.vertices.destroy();
      mesh?.indices.destroy();
    }
    drawn = null;
  };
  const data = new ArrayBuffer(BLOCK_WORDS * FLOAT);
  const floats = new Float32Array(data);
  const words = new Uint32Array(data);

  return {
    water: true,
    prepare: ({ eye }) => {
      const network = rivers();
      if (network !== (drawn?.of ?? null)) {
        free();
        if (network !== null) drawn = uploaded(network);
      }
      if (drawn === null) return;
      const high = eye.map((x) => Math.fround(x));
      floats.set(high, 0);
      floats.set(
        eye.map((x, axis) => x - (high[axis] ?? 0)),
        4,
      );
      const cover = standInCover(shown, eye);
      words.set([cover.standIns, cover.holes], 8);
      device.queue.writeBuffer(block, 0, data);
      device.queue.writeBuffer(
        planesFor(cover.planes.byteLength),
        0,
        cover.planes,
      );
      counts.uploads += 2;
      counts.uploadBytes += data.byteLength + cover.planes.byteLength;
    },
    draw: (pass, _view, into) => {
      // A ribbon's depth comes from its fragment, which a pass of depth alone
      // does not run.
      if (drawn === null || ownGroup === null || into.format === null) return;
      pass.setBindGroup(1, ownGroup);
      // The lakes first: a river's end inside one lies under its water.
      for (const [pipeline, mesh] of [
        [lakePipelineIn, drawn.lakes],
        [pipelineIn, drawn.ribbons],
      ] as const) {
        if (mesh.count === 0) continue;
        pass.setPipeline(pipeline(into));
        pass.setVertexBuffer(0, mesh.vertices);
        pass.setIndexBuffer(mesh.indices, 'uint32');
        pass.drawIndexed(mesh.count);
        counts.draws += 1;
      }
    },
    dispose: () => {
      free();
      block.destroy();
      planes?.destroy();
    },
  };
}
