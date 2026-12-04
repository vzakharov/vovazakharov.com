import type { CanDispose } from '@/kernel/shared/typings';

import { assemble } from '@/gpu/shared/shader';

import { CLOUDS_BAKE } from './clouds-bake.shader.generated';
import { NOISE_SIZES } from './clouds-numbers';

/** Texels a side of a workgroup of `bakeCloudNoise`. */
const WORKGROUP = 4;

/** The two noise volumes the deck is carved from. */
export type CloudNoise = CanDispose & {
  readonly shape: GPUTextureView;
  readonly detail: GPUTextureView;
};

/**
 * The noise volumes, each level of each baked once on `device`'s queue with
 * the lattices it holds: they never change after.
 */
export function bakeCloudNoise(device: GPUDevice): CloudNoise {
  const layout = device.createBindGroupLayout({
    label: 'cloud noise bake',
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.COMPUTE,
        buffer: { type: 'uniform' },
      },
      {
        binding: 1,
        visibility: GPUShaderStage.COMPUTE,
        storageTexture: {
          access: 'write-only',
          format: 'rgba8unorm',
          viewDimension: '3d',
        },
      },
    ],
  });
  const pipeline = device.createComputePipeline({
    label: 'cloud noise bake',
    layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }),
    compute: {
      module: device.createShaderModule({
        label: 'cloud noise bake',
        code: assemble([CLOUDS_BAKE]),
      }),
      entryPoint: 'bakeCloudNoise',
    },
  });
  const encoder = device.createCommandEncoder({ label: 'cloud noise bake' });
  const pass = encoder.beginComputePass({ label: 'cloud noise bake' });
  pass.setPipeline(pipeline);
  const blocks: GPUBuffer[] = [];
  const volume = (side: number, detail: boolean): GPUTexture => {
    const levels = Math.log2(side) + 1;
    const texture = device.createTexture({
      label: detail ? 'cloud detail' : 'cloud shape',
      size: [side, side, side],
      dimension: '3d',
      format: 'rgba8unorm',
      mipLevelCount: levels,
      usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
    });
    for (let level = 0; level < levels; level++) {
      const size = side >> level;
      const block = device.createBuffer({
        label: 'cloud noise bake',
        size: 16,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
      device.queue.writeBuffer(
        block,
        0,
        new Uint32Array([size, size >> 1, detail ? 1 : 0, 0]),
      );
      blocks.push(block);
      pass.setBindGroup(
        0,
        device.createBindGroup({
          label: 'cloud noise bake',
          layout,
          entries: [
            { binding: 0, resource: { buffer: block } },
            {
              binding: 1,
              resource: texture.createView({
                dimension: '3d',
                baseMipLevel: level,
                mipLevelCount: 1,
              }),
            },
          ],
        }),
      );
      const groups = Math.ceil(size / WORKGROUP);
      pass.dispatchWorkgroups(groups, groups, groups);
    }
    return texture;
  };
  const shape = volume(NOISE_SIZES.shape, false);
  const detail = volume(NOISE_SIZES.detail, true);
  pass.end();
  device.queue.submit([encoder.finish()]);
  for (const block of blocks) block.destroy();
  return {
    shape: shape.createView({ dimension: '3d' }),
    detail: detail.createView({ dimension: '3d' }),
    dispose: () => {
      shape.destroy();
      detail.destroy();
    },
  };
}
