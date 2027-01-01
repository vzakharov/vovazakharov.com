/// <reference types="@webgpu/types" />

import { asError } from '@/kernel/shared/lib/error-class';

import { DEPTH_FORMAT } from '@/gpu/shared/frame';
import { assemble, compiled } from '@/gpu/shared/shader';

import { type Ink, INK_LAYOUT } from '../../../mesh';
import { type Drawable, SCENE_TARGETS } from '../../programs';
import { INK_STAGE } from '../lib/ink-stage.shader.generated';

/** Whatever ink there is in the rooms of one place. */
export type InkDrawn = Drawable & {
  /** Replaces the ink. */
  upload: (ink: Ink) => void;
};

/** Makes an empty `InkDrawn`. */
export type Inking = () => InkDrawn;

/** Takes away the share of the light there is that the ink hides, and changes nothing else. */
const HIDING: GPUBlendState = {
  color: { srcFactor: 'zero', dstFactor: 'one-minus-src-alpha' },
  alpha: { srcFactor: 'zero', dstFactor: 'one' },
};

/** Compiles the ink's pipeline, one for every floor; rejects with the compiler's words. */
async function compileInk(
  device: GPUDevice,
  uniform: GPUBindGroupLayout,
): Promise<GPURenderPipeline> {
  const shader = await compiled(
    device,
    "The ink's shader",
    assemble([INK_STAGE]),
  );
  return device.createRenderPipelineAsync({
    layout: device.createPipelineLayout({ bindGroupLayouts: [uniform] }),
    vertex: { module: shader, entryPoint: 'inkVertex', buffers: [INK_LAYOUT] },
    fragment: {
      module: shader,
      entryPoint: 'inkFragment',
      // A room's light is in the first, a walker's in the second.
      targets: SCENE_TARGETS.map((target, at) =>
        at < 2 ? { ...target, blend: HIDING } : { ...target, writeMask: 0 },
      ),
    },
    primitive: { topology: 'triangle-strip' },
    depthStencil: {
      format: DEPTH_FORMAT,
      depthWriteEnabled: false,
      depthCompare: 'greater',
    },
  });
}

/**
 * Makes places for ink on `device`, seen through groups of the layout
 * `uniform`. Nothing is compiled before the first ink is uploaded to any of
 * them, and none shows until it is; `onError` hears a shader that does not
 * compile.
 */
export function inkingOn(
  device: GPUDevice,
  uniform: GPUBindGroupLayout,
  onError: (error: Error) => void,
): Inking {
  let pipeline: GPURenderPipeline | null = null;
  let isCompiling = false;
  const compile = async (): Promise<void> => {
    pipeline = await compileInk(device, uniform);
  };
  return () => {
    let buffer: GPUBuffer | null = null;
    let pieces = 0;
    return {
      upload: ({ data, count }) => {
        pieces = count;
        if (count === 0) return;
        if (buffer === null || buffer.size < data.byteLength) {
          buffer?.destroy();
          // Half as large again, so that a line that grows is not a buffer a frame.
          buffer = device.createBuffer({
            size: Math.ceil(data.byteLength * 0.375) * 4,
            usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
          });
        }
        device.queue.writeBuffer(buffer, 0, data);
        if (isCompiling) return;
        isCompiling = true;
        compile().catch((error: unknown) => {
          onError(asError(error));
        });
      },
      draw: (pass, group) => {
        if (pipeline === null || buffer === null || pieces === 0) return;
        pass.setBindGroup(0, group);
        pass.setPipeline(pipeline);
        pass.setVertexBuffer(0, buffer);
        pass.draw(4, pieces);
      },
      dispose: () => {
        buffer?.destroy();
        buffer = null;
      },
    };
  };
}
