import { assemble } from '@/gpu/shared/shader';

import { type Layer, pipelinesBy, type Stage } from '@/island/shared/frame';
import type { RiverNetwork } from '@/island/entities/terrain';

import { RIBBON_FLOATS, riverRibbons } from './river-ribbons';
import { RIVERS } from './rivers.shader.generated';

const FLOAT = Float32Array.BYTES_PER_ELEMENT;

/** Floats of the layer's block, as `Rivers` reads them. */
const BLOCK_FLOATS = 8;

/**
 * The world's rivers seen from the air: every river of `rivers()` in one
 * buffer, made when the network first shows or changes, and drawn in one call
 * over the land, tested against its depth and writing none. Each frame writes
 * the layer's block alone.
 */
export function riversLayerOn(
  stage: Stage,
  rivers: () => RiverNetwork | null,
): Layer {
  const { device, counts, frameLayout, airLayout } = stage;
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
    ],
  });
  const block = device.createBuffer({
    label: 'rivers',
    size: BLOCK_FLOATS * FLOAT,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const ownGroup = device.createBindGroup({
    label: 'rivers',
    layout: ownLayout,
    entries: [{ binding: 0, resource: { buffer: block } }],
  });
  const pipelineIn = pipelinesBy(({ format, depthFormat, samples }) =>
    device.createRenderPipeline({
      label: 'rivers',
      layout: device.createPipelineLayout({
        bindGroupLayouts: [frameLayout, ownLayout, airLayout],
      }),
      vertex: {
        module: compiled,
        entryPoint: 'riverVertex',
        buffers: [
          {
            arrayStride: RIBBON_FLOATS * FLOAT,
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x3' },
              { shaderLocation: 1, offset: 3 * FLOAT, format: 'float32x3' },
              { shaderLocation: 2, offset: 6 * FLOAT, format: 'float32x4' },
              { shaderLocation: 3, offset: 10 * FLOAT, format: 'float32' },
              { shaderLocation: 4, offset: 11 * FLOAT, format: 'float32' },
              { shaderLocation: 5, offset: 12 * FLOAT, format: 'float32' },
              { shaderLocation: 6, offset: 13 * FLOAT, format: 'float32x2' },
            ],
          },
        ],
      },
      fragment: {
        module: compiled,
        entryPoint: 'riverFragment',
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

  /** A network's ribbons on the GPU. */
  const uploaded = (of: RiverNetwork) => {
    const { vertices, indices } = riverRibbons(of);
    return {
      of,
      vertices: bufferOf('rivers', GPUBufferUsage.VERTEX, vertices),
      indices: bufferOf('river indices', GPUBufferUsage.INDEX, indices),
      count: indices.length,
    };
  };
  let drawn: ReturnType<typeof uploaded> | null = null;
  const free = () => {
    drawn?.vertices.destroy();
    drawn?.indices.destroy();
    drawn = null;
  };
  const data = new Float32Array(BLOCK_FLOATS);

  return {
    prepare: ({ eye }) => {
      const network = rivers();
      if (network !== (drawn?.of ?? null)) {
        free();
        if (network !== null) drawn = uploaded(network);
      }
      if (drawn === null || drawn.count === 0) return;
      const high = eye.map((x) => Math.fround(x));
      data.set(high, 0);
      data.set(
        eye.map((x, axis) => x - (high[axis] ?? 0)),
        4,
      );
      device.queue.writeBuffer(block, 0, data);
      counts.uploads += 1;
      counts.uploadBytes += data.byteLength;
    },
    draw: (pass, _view, into) => {
      // A ribbon's depth comes from its fragment, which a pass of depth alone
      // does not run.
      if (drawn === null || drawn.count === 0 || into.format === null) return;
      pass.setPipeline(pipelineIn(into));
      pass.setBindGroup(1, ownGroup);
      pass.setVertexBuffer(0, drawn.vertices);
      pass.setIndexBuffer(drawn.indices, 'uint32');
      pass.drawIndexed(drawn.count);
      counts.draws += 1;
    },
    dispose: () => {
      free();
      block.destroy();
    },
  };
}
