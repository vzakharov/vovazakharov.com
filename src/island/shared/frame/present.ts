import type { CanDispose } from '@/kernel/shared/typings';

import { assemble } from '@/gpu/shared/shader';

import { PRESENT } from './present.shader.generated';

/**
 * The last pass of the frame, and the whole of what stands between the HDR
 * target and the screen: `present.wgsl`'s fixed exposure and sRGB encode.
 * This file and that shader are the two a post-processing chain replaces.
 */
export type Presenter = CanDispose & {
  /** Draws the single-sampled HDR texture behind `hdr` onto `screen`. */
  readonly present: (
    encoder: GPUCommandEncoder,
    hdr: GPUTextureView,
    screen: GPUTextureView,
  ) => void;
};

/** A presenter drawing onto a screen of `format`. */
export function presenter(
  device: GPUDevice,
  format: GPUTextureFormat,
): Presenter {
  const compiled = device.createShaderModule({
    label: 'present',
    code: assemble([PRESENT]),
  });
  const pipeline = device.createRenderPipeline({
    label: 'present',
    layout: 'auto',
    vertex: { module: compiled, entryPoint: 'presentVertex' },
    fragment: {
      module: compiled,
      entryPoint: 'presentFragment',
      targets: [{ format }],
    },
  });
  /** The group over the HDR view last presented, remade when the target is. */
  let bound: { hdr: GPUTextureView; group: GPUBindGroup } | null = null;
  return {
    present: (encoder, hdr, screen) => {
      if (bound?.hdr !== hdr) {
        bound = {
          hdr,
          group: device.createBindGroup({
            layout: pipeline.getBindGroupLayout(0),
            entries: [{ binding: 0, resource: hdr }],
          }),
        };
      }
      const pass = encoder.beginRenderPass({
        label: 'present',
        colorAttachments: [{ view: screen, loadOp: 'clear', storeOp: 'store' }],
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bound.group);
      pass.draw(3);
      pass.end();
    },
    dispose: () => {
      bound = null;
    },
  };
}
