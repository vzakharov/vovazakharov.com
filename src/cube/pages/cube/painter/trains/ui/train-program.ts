/// <reference types="@webgpu/types" />

import { DEPTH_FORMAT } from '@/gpu/shared/frame';
import { compiled } from '@/gpu/shared/shader';

import { COACH_LAYOUT } from '../../../carriages';
import { type Programs, SCENE_TARGETS } from '../../programs';
import { trainSource } from '../../../train-stage';

/** What is told of half a carriage, each four floats: `train-stage.wgsl` says what of. */
const HALF_VECTORS = 8;
export const HALF_FLOATS = HALF_VECTORS * 4;

const HALF_LAYOUT: GPUVertexBufferLayout = {
  arrayStride: HALF_FLOATS * 4,
  stepMode: 'instance',
  attributes: Array.from({ length: HALF_VECTORS }, (_, nth) => ({
    shaderLocation: 4 + nth,
    offset: nth * 16,
    format: 'float32x4' as const,
  })),
};

/** Lays a pane's own light over what is seen through it, and leaves how far off that is. */
const GLAZING: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
  alpha: { srcFactor: 'zero', dstFactor: 'one' },
};

/** What draws a train: all one does not see through, and its panes. */
export type TrainProgram = Record<'solid' | 'panes', GPURenderPipeline>;

/** Compiles it; rejects with the compiler's words. */
export async function compileTrains(
  device: GPUDevice,
  { uniform, board }: Programs['layouts'],
): Promise<TrainProgram> {
  const shader = await compiled(device, "The trains' shader", trainSource());
  const layout = device.createPipelineLayout({
    bindGroupLayouts: [uniform, board],
  });
  const vertex: GPUVertexState = {
    module: shader,
    entryPoint: 'trainVertex',
    buffers: [COACH_LAYOUT, HALF_LAYOUT],
  };
  const depth = { format: DEPTH_FORMAT, depthCompare: 'greater' } as const;
  const [solid, panes] = await Promise.all([
    device.createRenderPipelineAsync({
      layout,
      vertex,
      fragment: {
        module: shader,
        entryPoint: 'trainFragment',
        targets: SCENE_TARGETS,
      },
      primitive: { topology: 'triangle-list', cullMode: 'back' },
      depthStencil: { ...depth, depthWriteEnabled: true },
    }),
    device.createRenderPipelineAsync({
      layout,
      vertex,
      fragment: {
        module: shader,
        entryPoint: 'paneFragment',
        targets: SCENE_TARGETS.map((target, at) =>
          at === 0
            ? { ...target, blend: GLAZING }
            : { ...target, writeMask: 0 },
        ),
      },
      primitive: { topology: 'triangle-list' },
      depthStencil: { ...depth, depthWriteEnabled: false },
    }),
  ]);
  return { solid, panes };
}
