/// <reference types="@webgpu/types" />

import { DEPTH_FORMAT } from '@/gpu/shared/frame';
import { assemble, compiled } from '@/gpu/shared/shader';

import { VERTEX_LAYOUT } from '../../../mesh';
import { SCENE_TARGETS } from '../../programs';
import { GLASS_STAGE } from '../lib/glass-stage.shader.generated';

/** What draws machines' glasses, and the light they throw. */
export type GlassProgram = {
  /** Group 1 of both: a machine's picture and marquee, their sampler, and its light. */
  bindings: GPUBindGroupLayout;
  glass: GPURenderPipeline;
  thrown: GPURenderPipeline;
};

/** Laid over the light there is, adding to it and changing nothing else. */
const ADDED: GPUBlendState = {
  color: { srcFactor: 'one', dstFactor: 'one' },
  alpha: { srcFactor: 'zero', dstFactor: 'one' },
};

/** Compiles the glasses' program, one for every floor; rejects with the compiler's words. */
export async function compileGlass(
  device: GPUDevice,
  uniform: GPUBindGroupLayout,
): Promise<GlassProgram> {
  const visibility = GPUShaderStage.FRAGMENT;
  const layout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility, texture: {} },
      { binding: 1, visibility, texture: {} },
      { binding: 2, visibility, sampler: {} },
      { binding: 3, visibility, buffer: {} },
    ],
  });
  const shader = await compiled(
    device,
    "The machines' glasses' shader",
    assemble([GLASS_STAGE]),
  );
  const pipeline = async (
    entryPoint: string,
    targets: GPUColorTargetState[],
    depthWriteEnabled: boolean,
  ): Promise<GPURenderPipeline> =>
    device.createRenderPipelineAsync({
      layout: device.createPipelineLayout({
        bindGroupLayouts: [uniform, layout],
      }),
      vertex: {
        module: shader,
        entryPoint: 'vertexMain',
        buffers: [VERTEX_LAYOUT],
      },
      fragment: { module: shader, entryPoint, targets },
      primitive: { topology: 'triangle-list', cullMode: 'back' },
      depthStencil: {
        format: DEPTH_FORMAT,
        depthWriteEnabled,
        depthCompare: 'greater',
      },
    });
  const [glass, thrown] = await Promise.all([
    pipeline('glassFragment', SCENE_TARGETS, true),
    pipeline(
      'thrownFragment',
      SCENE_TARGETS.map((target, at) =>
        at === 0 ? { ...target, blend: ADDED } : { ...target, writeMask: 0 },
      ),
      false,
    ),
  ]);
  return { bindings: layout, glass, thrown };
}
