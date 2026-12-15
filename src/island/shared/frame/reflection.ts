import { COVER, cover, SCENE_FORMAT } from '@/gpu/shared/frame';
import { assemble, f32, wgsl } from '@/gpu/shared/shader';

import { REFLECTION_COPY } from './reflection-copy.shader.generated';

/** Below the lowest cloud base. Above it clouds must occlude the water. */
export const REFLECT_BELOW = 400;
export const REFLECTION_GROUP = 3;

export const REFLECTION_NUMBERS = wgsl(
  'island/shared/frame/reflection',
  /* wgsl */ `
const REFLECT_BELOW = ${f32(REFLECT_BELOW)};
const REFLECTION_GROUP = ${String(REFLECTION_GROUP)};
`,
);

/** The scene seen by water. Group 3 always reads a valid texture, even
 * above the clouds where the frame skips the copy and water sees only sky. */
export function reflectionOn(device: GPUDevice) {
  const layout = device.createBindGroupLayout({
    label: 'reflected scene',
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
    ],
  });
  const filter = device.createSampler({
    minFilter: 'linear',
    magFilter: 'linear',
  });
  const compiled = device.createShaderModule({
    label: 'reflection',
    code: assemble([COVER, REFLECTION_COPY]),
  });
  const pipeline = device.createRenderPipeline({
    label: 'reflection',
    layout: 'auto',
    vertex: { module: compiled, entryPoint: 'coverVertex' },
    fragment: {
      module: compiled,
      entryPoint: 'reflectionFragment',
      targets: [{ format: SCENE_FORMAT }],
    },
  });

  function target(width: number, height: number) {
    const texture = device.createTexture({
      label: 'reflected scene',
      size: [width, height],
      format: SCENE_FORMAT,
      usage:
        GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    const view = texture.createView();
    const group = device.createBindGroup({
      layout,
      entries: [
        { binding: 0, resource: view },
        { binding: 1, resource: filter },
      ],
    });
    return {
      view,
      group,
      dispose: () => {
        texture.destroy();
      },
    };
  }

  const { group: empty, dispose } = target(1, 1);
  return {
    layout,
    empty,
    dispose,
    /** Owned by the multisampled scene it reads, including on resize. */
    forScene: (colour: GPUTexture, depth: GPUTexture) => {
      const { view, ...copy } = target(
        Math.ceil(colour.width / 2),
        Math.ceil(colour.height / 2),
      );
      const source = device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: colour.createView() },
          { binding: 1, resource: depth.createView() },
        ],
      });
      return {
        ...copy,
        capture: (encoder: GPUCommandEncoder) => {
          cover(encoder, pipeline, [source], view);
        },
      };
    },
  };
}
