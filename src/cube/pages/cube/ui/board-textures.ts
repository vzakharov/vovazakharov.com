/// <reference types="@webgpu/types" />

import type { CanDispose, WithId, WithKey } from '@/kernel/shared/typings';

import { createHalver, levelsOf } from '@/gpu/shared/frame';

import type { Scenery } from '../lib/mesh';

/**
 * Faces of one floor sharing one texture: `scenery` holds them, and `image`
 * is drawn once per `id`, the first time the id is uploaded since an upload
 * without it.
 */
export type Boards = WithId & {
  image: () => GPUCopyExternalImageSource & { width: number; height: number };
  scenery: Scenery;
};

export type WithBoards = { boards: readonly Boards[] };

/** The boards that hang at one instant; `key` differs whenever they do, so a frame re-uploads them only then. */
export type HungBoards = WithKey & WithBoards;

/** The boards' textures, each painted once and kept while it is shown. */
export type BoardTextures = CanDispose & {
  /** The bind group sampling `boards`' texture, painted if it is not held. */
  groupOf: (boards: Boards) => GPUBindGroup;
  /**
   * Lets go of every texture whose id `kept` lacks, so a long walk holds
   * only the floors in view; one back in view is painted again.
   */
  keepOnly: (kept: ReadonlySet<string>) => void;
};

const FORMAT = 'rgba8unorm';

/**
 * What makes sets of board textures on `device`, each texture bound by
 * `layout`. A texture has its mips, without which a pen's line far off is a row
 * of dots, and is sampled along the slant, so that the mips do not blur a sign
 * seen from the side.
 */
export function boardTexturesOn(
  device: GPUDevice,
  layout: GPUBindGroupLayout,
): () => BoardTextures {
  const halver = createHalver(device, FORMAT);
  const sampler = device.createSampler({
    magFilter: 'linear',
    minFilter: 'linear',
    mipmapFilter: 'linear',
    maxAnisotropy: 8,
  });

  const painted = (image: Boards['image']): GPUTexture => {
    const source = image();
    const { width, height } = source;
    const texture = device.createTexture({
      size: [width, height],
      format: FORMAT,
      mipLevelCount: levelsOf(width, height),
      usage:
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.RENDER_ATTACHMENT,
    });
    device.queue.copyExternalImageToTexture({ source }, { texture }, [
      width,
      height,
    ]);
    const encoder = device.createCommandEncoder();
    halver(texture).fill(encoder);
    device.queue.submit([encoder.finish()]);
    return texture;
  };

  return () => {
    const textures = new Map<
      string,
      { texture: GPUTexture; group: GPUBindGroup }
    >();
    return {
      groupOf: ({ id, image }) => {
        const known = textures.get(id);
        if (known !== undefined) return known.group;
        const texture = painted(image);
        const group = device.createBindGroup({
          layout,
          entries: [
            { binding: 0, resource: texture.createView() },
            { binding: 1, resource: sampler },
          ],
        });
        textures.set(id, { texture, group });
        return group;
      },
      keepOnly: (kept) => {
        for (const [id, { texture }] of textures) {
          if (kept.has(id)) continue;
          texture.destroy();
          textures.delete(id);
        }
      },
      dispose: () => {
        for (const { texture } of textures.values()) texture.destroy();
        textures.clear();
      },
    };
  };
}
