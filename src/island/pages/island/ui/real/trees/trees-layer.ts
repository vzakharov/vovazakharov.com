import { assemble } from '@/gpu/shared/shader';

import { type Layer, pipelinesBy, type Stage } from '@/island/shared/frame';

import type { InstanceRange } from '../../../model/tree-blocks';
import { TREE_VERTEX_FLOATS, treeMesh } from '../../../model/tree-mesh';
import type { LayersWorld } from '../tile-tenants';
import {
  heldBlocks,
  INSTANCE_BYTES,
  type ShownBlock,
} from './tree-blocks-held';
import { SHAPE_SKELETONS } from './tree-constants';
import { TREE_NEAR } from './tree-near.shader.generated';
import { TREE_SHADE } from './tree-shade.shader.generated';

const FLOAT = Float32Array.BYTES_PER_ELEMENT;

/** A vertex attribute of four floats, `offset` floats into its vertex. */
const four = (shaderLocation: number, offset: number): GPUVertexAttribute => ({
  shaderLocation,
  offset: offset * FLOAT,
  format: 'float32x4',
});

/** A block's instances as a vertex buffer, an instance a step. */
const INSTANCES: GPUVertexBufferLayout = {
  arrayStride: INSTANCE_BYTES,
  stepMode: 'instance',
  attributes: [four(4, 0), four(5, 4), four(6, 8), four(7, 12)],
};

/** Vertices `shadeVertex` draws an instance: two patches of two triangles. */
const SHADE_VERTICES = 12;

/**
 * Where one shape's mesh lies in the buffers every shape shares: its indices'
 * range, counted from `baseVertex`.
 */
type ShapeMesh = InstanceRange & { readonly baseVertex: number };

/**
 * The trees of the real look: every shape's mesh built once, and each block of
 * trees about the eye drawn as one instanced draw a shape, over the shade its
 * trees lay on the ground.
 */
export function treesLayerOn(stage: Stage, world: LayersWorld): Layer {
  const { device, counts, frameLayout, airLayout } = stage;
  const meshes = SHAPE_SKELETONS.map((skeleton) => treeMesh(skeleton));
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
    const { length } = indices;
    shapes.push({
      first: indexAt,
      length,
      baseVertex: vertexAt / TREE_VERTEX_FLOATS,
    });
    vertexAt += vertices.length;
    indexAt += length;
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
        bindGroupLayouts: [frameLayout, blocksLayout, airLayout],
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
          INSTANCES,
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

  const shadeCompiled = device.createShaderModule({
    label: 'tree shade',
    code: assemble([TREE_SHADE]),
  });
  // Shade takes light from what is drawn already and leaves depth alone, so
  // it is drawn before the trees and only where there is colour to darken.
  const shadeIn = pipelinesBy(({ format, depthFormat, samples }) => {
    if (format === null) throw new Error('tree shade: a pass with no colour');
    return device.createRenderPipeline({
      label: 'tree shade',
      layout: device.createPipelineLayout({
        bindGroupLayouts: [frameLayout, blocksLayout],
      }),
      vertex: {
        module: shadeCompiled,
        entryPoint: 'shadeVertex',
        buffers: [INSTANCES],
      },
      fragment: {
        module: shadeCompiled,
        entryPoint: 'shadeFragment',
        targets: [
          {
            format,
            blend: {
              color: { srcFactor: 'zero', dstFactor: 'one-minus-src-alpha' },
              alpha: { srcFactor: 'zero', dstFactor: 'one' },
            },
          },
        ],
      },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: {
        format: depthFormat,
        depthWriteEnabled: false,
        depthCompare: 'greater',
      },
      multisample: { count: samples },
    });
  });

  let shown: ShownBlock[] = [];

  return {
    prepare: (view) => {
      shown = held.prepare(view);
    },
    draw: (pass, _view, into) => {
      if (shown.length === 0) return;
      pass.setBindGroup(1, blocksGroup);
      let draws = 0;
      if (into.format !== null) {
        pass.setPipeline(shadeIn(into));
        for (const { buffer, ranges } of shown) {
          const trees = ranges.reduce((sum, { length }) => sum + length, 0);
          pass.setVertexBuffer(0, buffer);
          pass.draw(SHADE_VERTICES, trees);
          draws += 1;
        }
      }
      pass.setPipeline(pipelineIn(into));
      pass.setVertexBuffer(0, vertexBuffer);
      pass.setIndexBuffer(indexBuffer, 'uint16');
      for (const { buffer, ranges } of shown) {
        pass.setVertexBuffer(1, buffer);
        for (const [shape, { first, length }] of ranges.entries()) {
          const mesh = shapes[shape];
          if (length === 0 || mesh === undefined) continue;
          pass.drawIndexed(
            mesh.length,
            length,
            mesh.first,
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
