import { COVER } from '@/gpu/shared/frame';
import { assemble, type Wgsl } from '@/gpu/shared/shader';

import type { FrameView, Layer, Stage } from '@/island/shared/frame';

type CoverLayerParams = {
  readonly label: string;
  readonly shader: Wgsl;
  /** The fragment stage's entry point, drawn over `COVER`'s `coverVertex`. */
  readonly entry: string;
  /** Whether the layer writes the depth of what it draws. */
  readonly depth: boolean;
  /**
   * The floats of the layer's uniform block at group 1, binding 0, this
   * frame; none for a shader that declares no group 1.
   */
  readonly block?: (view: FrameView) => Float32Array<ArrayBuffer>;
};

/**
 * A layer drawing one screen-covering triangle with `shader`, under the air
 * and fed a uniform block of its own each frame: what a surface found per
 * pixel — the sky, a sphere met by the pixel's ray — is drawn with, in the
 * scene's pass alone.
 */
export function coverLayer(
  { device, scene, frameLayout, airLayout, counts }: Stage,
  { label, shader, entry, depth, block }: CoverLayerParams,
): Layer {
  const compiled = device.createShaderModule({
    label,
    code: assemble([COVER, shader]),
  });
  const ownLayout = device.createBindGroupLayout({
    label,
    entries:
      block === undefined
        ? []
        : [
            {
              binding: 0,
              visibility: GPUShaderStage.FRAGMENT,
              buffer: { type: 'uniform' },
            },
          ],
  });
  const { format, depthFormat, samples } = scene;
  const pipeline = device.createRenderPipeline({
    label,
    layout: device.createPipelineLayout({
      bindGroupLayouts: [frameLayout, ownLayout, airLayout],
    }),
    vertex: { module: compiled, entryPoint: 'coverVertex' },
    fragment: {
      module: compiled,
      entryPoint: entry,
      targets: format === null ? [] : [{ format }],
    },
    depthStencil: {
      format: depthFormat,
      depthWriteEnabled: depth,
      depthCompare: depth ? 'greater' : 'always',
    },
    multisample: { count: samples },
  });
  let buffer: GPUBuffer | null = null;
  let group: GPUBindGroup | null =
    block === undefined
      ? device.createBindGroup({ label, layout: ownLayout, entries: [] })
      : null;
  return {
    prepare: (view) => {
      if (block === undefined) return;
      const data = block(view);
      if (buffer === null) {
        buffer = device.createBuffer({
          label,
          size: data.byteLength,
          usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });
        group = device.createBindGroup({
          label,
          layout: ownLayout,
          entries: [{ binding: 0, resource: { buffer } }],
        });
      }
      device.queue.writeBuffer(buffer, 0, data);
      counts.uploads += 1;
      counts.uploadBytes += data.byteLength;
    },
    draw: (pass, _view, into) => {
      if (group === null || into !== scene) return;
      pass.setPipeline(pipeline);
      pass.setBindGroup(1, group);
      pass.draw(3);
      counts.draws += 1;
    },
    dispose: () => {
      buffer?.destroy();
    },
  };
}
