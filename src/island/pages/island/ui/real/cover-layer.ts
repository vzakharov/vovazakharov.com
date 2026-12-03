import { assemble, type Wgsl } from '@/gpu/shared/shader';

import type { FrameView, Layer, Stage } from '@/island/shared/frame';

type CoverLayerParams = {
  readonly label: string;
  readonly shader: Wgsl;
  /** The entry points' shared stem: `<stem>Vertex` and `<stem>Fragment`. */
  readonly entry: string;
  /** Whether the layer writes the depth of what it draws. */
  readonly depth: boolean;
  /** The floats of the layer's uniform block at group 1, binding 0, this frame. */
  readonly block: (view: FrameView) => Float32Array<ArrayBuffer>;
};

/**
 * A layer drawing one screen-covering triangle with `shader`, fed one uniform
 * block of its own each frame: what a surface found per pixel — a flat sky, a
 * sphere met by the pixel's ray — is drawn with, in the scene's pass alone.
 */
export function coverLayer(
  { device, scene, frameLayout, counts }: Stage,
  { label, shader, entry, depth, block }: CoverLayerParams,
): Layer {
  const compiled = device.createShaderModule({
    label,
    code: assemble([shader]),
  });
  const ownLayout = device.createBindGroupLayout({
    label,
    entries: [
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
      bindGroupLayouts: [frameLayout, ownLayout],
    }),
    vertex: { module: compiled, entryPoint: `${entry}Vertex` },
    fragment: {
      module: compiled,
      entryPoint: `${entry}Fragment`,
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
  let group: GPUBindGroup | null = null;
  return {
    prepare: (view) => {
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
