import { assemble } from '@/gpu/shared/shader';

import { type Layer, pipelinesBy, type Stage } from '@/island/shared/frame';

import { TREE_SHAPES } from '../../../model/tree-blocks';
import { TREE_VERTEX_FLOATS, treeMesh } from '../../../model/tree-mesh';
import { treeSkeleton } from '../../../model/tree-skeleton';
import type { LayersWorld } from '../tile-tenants';
import {
  heldBlocks,
  INSTANCE_BYTES,
  type ShownBlock,
} from './tree-blocks-held';
import { TREE_NEAR } from './tree-near.shader.generated';

const FLOAT = Float32Array.BYTES_PER_ELEMENT;

/** A vertex attribute of four floats, `offset` floats into its vertex. */
const four = (shaderLocation: number, offset: number): GPUVertexAttribute => ({
  shaderLocation,
  offset: offset * FLOAT,
  format: 'float32x4',
});

/** Where one shape's mesh lies in the buffers every shape shares. */
type ShapeMesh = {
  readonly firstIndex: number;
  readonly count: number;
  readonly baseVertex: number;
};

/**
 * The trees of the real look: every shape's mesh built once, and each block of
 * trees about the eye drawn as one instanced draw a shape.
 */
export function treesLayerOn(stage: Stage, world: LayersWorld): Layer {
  const { device, counts, frameLayout } = stage;
  const meshes = TREE_SHAPES.map(({ form, variant }) =>
    treeMesh(treeSkeleton(form, variant)),
  );
  const vertexData = new Float32Array(
    meshes.reduce((sum, { vertices }) => sum + vertices.length, 0),
  );
  const indexData = new Uint16Array(
    // A buffer mapped as it is made is a whole number of words long.
    Math.ceil(
      meshes.reduce((sum, { indices }) => sum + indices.length, 0) / 2,
    ) * 2,
  );
  const shapes: ShapeMesh[] = [];
  let vertexAt = 0;
  let indexAt = 0;
  for (const { vertices, indices } of meshes) {
    vertexData.set(vertices, vertexAt);
    indexData.set(indices, indexAt);
    shapes.push({
      firstIndex: indexAt,
      count: indices.length,
      baseVertex: vertexAt / TREE_VERTEX_FLOATS,
    });
    vertexAt += vertices.length;
    indexAt += indices.length;
  }
  const vertexBuffer = device.createBuffer({
    label: 'tree meshes',
    size: vertexData.byteLength,
    usage: GPUBufferUsage.VERTEX,
    mappedAtCreation: true,
  });
  new Float32Array(vertexBuffer.getMappedRange()).set(vertexData);
  vertexBuffer.unmap();
  const indexBuffer = device.createBuffer({
    label: 'tree mesh indices',
    size: indexData.byteLength,
    usage: GPUBufferUsage.INDEX,
    mappedAtCreation: true,
  });
  new Uint16Array(indexBuffer.getMappedRange()).set(indexData);
  indexBuffer.unmap();
  counts.uploads += 2;
  counts.uploadBytes += vertexData.byteLength + indexData.byteLength;

  const compiled = device.createShaderModule({
    label: 'trees',
    code: assemble([TREE_NEAR]),
  });
  const blocksLayout = device.createBindGroupLayout({
    label: 'tree blocks',
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.VERTEX,
        buffer: { type: 'uniform' },
      },
    ],
  });
  const held = heldBlocks(stage, world);
  const blocksGroup = device.createBindGroup({
    label: 'tree blocks',
    layout: blocksLayout,
    entries: [{ binding: 0, resource: { buffer: held.tableBuffer } }],
  });
  // A pass that keeps depth alone draws the same vertices with no fragment,
  // so a card of leaves is whole there.
  const pipelineIn = pipelinesBy(({ format, depthFormat, samples }) =>
    device.createRenderPipeline({
      label: 'trees',
      layout: device.createPipelineLayout({
        bindGroupLayouts: [frameLayout, blocksLayout],
      }),
      vertex: {
        module: compiled,
        entryPoint: 'treeVertex',
        buffers: [
          {
            arrayStride: TREE_VERTEX_FLOATS * FLOAT,
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x3' },
              { shaderLocation: 1, offset: 3 * FLOAT, format: 'float32x3' },
              { shaderLocation: 2, offset: 6 * FLOAT, format: 'float32x2' },
              four(3, 8),
            ],
          },
          {
            arrayStride: INSTANCE_BYTES,
            stepMode: 'instance',
            attributes: [four(4, 0), four(5, 4), four(6, 8), four(7, 12)],
          },
        ],
      },
      fragment:
        format === null
          ? undefined
          : {
              module: compiled,
              entryPoint: 'treeFragment',
              targets: [{ format }],
            },
      // A card of leaves is seen from both its sides.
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

  let shown: ShownBlock[] = [];

  return {
    prepare: (view) => {
      shown = held.prepare(view);
    },
    draw: (pass, _view, into) => {
      if (shown.length === 0) return;
      pass.setPipeline(pipelineIn(into));
      pass.setBindGroup(1, blocksGroup);
      pass.setVertexBuffer(0, vertexBuffer);
      pass.setIndexBuffer(indexBuffer, 'uint16');
      let draws = 0;
      for (const { buffer, ranges } of shown) {
        pass.setVertexBuffer(1, buffer);
        for (const [shape, { first, count }] of ranges.entries()) {
          const mesh = shapes[shape];
          if (count === 0 || mesh === undefined) continue;
          pass.drawIndexed(
            mesh.count,
            count,
            mesh.firstIndex,
            mesh.baseVertex,
            first,
          );
          draws += 1;
        }
      }
      counts.draws += draws;
    },
    dispose: () => {
      held.dispose();
      vertexBuffer.destroy();
      indexBuffer.destroy();
    },
  };
}
