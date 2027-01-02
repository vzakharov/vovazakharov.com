/// <reference types="@webgpu/types" />

import type { CanDispose } from '@/kernel/shared/typings';

import type { Worn } from '@/cube/entities/world';

import type { FloorRange, Scenery } from '../../../mesh';

/** What holds things on the GPU and draws them in a pass that is under way. */
export type Drawable = CanDispose & {
  /** Draws all there is of it, seen through `group`. */
  draw: (pass: GPURenderPassEncoder, group: GPUBindGroup) => void;
};

/** A run of a vertex buffer and the pipeline that draws it. */
type Run = FloorRange & { pipeline: GPURenderPipeline };

/** A scenery on the GPU: its vertices, and the runs of them. */
export type Drawn = { buffer: GPUBuffer; runs: readonly Run[] };

/**
 * `scenery` on `device`, each run drawn by `pipelineOf` its floor and dress;
 * null for a scenery with no vertex.
 */
export function drawnOf(
  device: GPUDevice,
  { data, ranges }: Scenery,
  pipelineOf: (worn: Worn) => GPURenderPipeline,
): Drawn | null {
  if (data.byteLength === 0) return null;
  const buffer = device.createBuffer({
    size: data.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(buffer, 0, data);
  return {
    buffer,
    runs: ranges.map((range) => ({ ...range, pipeline: pipelineOf(range) })),
  };
}

export function drawRuns(
  pass: GPURenderPassEncoder,
  { buffer, runs }: Drawn,
): void {
  pass.setVertexBuffer(0, buffer);
  for (const { pipeline, firstVertex, count } of runs) {
    pass.setPipeline(pipeline);
    pass.draw(count, 1, firstVertex);
  }
}
