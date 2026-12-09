import type { CanDispose, Sized } from '@/kernel/shared/typings';

import { createBloom } from '@/gpu/shared/bloom';
import { COVER, cover } from '@/gpu/shared/frame';
import { assemble } from '@/gpu/shared/shader';

import { LENS } from './lens.shader.generated';

/**
 * Everything between the scene's target and the screen: the kit's bloom over
 * the scene, then `lens.wgsl`'s exposure, film curve and gamma.
 */
export type FrameLens = CanDispose & {
  /**
   * Draws the single-sampled scene behind `scene`, `size` across, onto
   * `screen`, exposed for an eye under `day` of daylight, 1 by day and 0 by
   * night.
   */
  readonly show: (
    encoder: GPUCommandEncoder,
    scene: GPUTextureView,
    size: Sized,
    screen: GPUTextureView,
    day: number,
  ) => void;
};

/** A lens drawing onto a screen of `format`. */
export function frameLens(
  device: GPUDevice,
  format: GPUTextureFormat,
): FrameLens {
  const bloom = createBloom(device);
  const compiled = device.createShaderModule({
    label: 'lens',
    code: assemble([COVER, LENS]),
  });
  const pipeline = device.createRenderPipeline({
    label: 'lens',
    layout: 'auto',
    vertex: { module: compiled, entryPoint: 'coverVertex' },
    fragment: {
      module: compiled,
      entryPoint: 'lensFragment',
      targets: [{ format }],
    },
  });
  const bilinear = device.createSampler({
    magFilter: 'linear',
    minFilter: 'linear',
  });
  const daylight = device.createBuffer({
    label: 'lens day',
    size: 16,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  /** The group over the views last shown, remade when either is. */
  let bound: {
    scene: GPUTextureView;
    glow: GPUTextureView;
    group: GPUBindGroup;
  } | null = null;
  return {
    show: (encoder, scene, { width, height }, screen, day) => {
      device.queue.writeBuffer(daylight, 0, Float32Array.of(day, 0, 0, 0));
      const glow = bloom.run(encoder, scene, width, height);
      if (bound?.scene !== scene || bound.glow !== glow) {
        bound = {
          scene,
          glow,
          group: device.createBindGroup({
            label: 'lens',
            layout: pipeline.getBindGroupLayout(0),
            entries: [
              { binding: 0, resource: scene },
              { binding: 1, resource: glow },
              { binding: 2, resource: bilinear },
              { binding: 3, resource: { buffer: daylight } },
            ],
          }),
        };
      }
      cover(encoder, pipeline, [bound.group], screen);
    },
    dispose: () => {
      bound = null;
      bloom.dispose();
      daylight.destroy();
    },
  };
}
