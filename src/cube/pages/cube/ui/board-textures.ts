/// <reference types="@webgpu/types" />

import type { CanDispose, WithId } from '@/kernel/shared/typings';

import type { Halver } from '@/gpu/shared/frame';

import type { Scenery } from '../lib/mesh';

/**
 * Faces of one floor sharing one texture: `scenery` holds them, and `image`
 * is drawn once per `id`, the first time the id is uploaded since an upload
 * without it. One that `fades` blurs into its own mean colour with distance.
 */
export type Boards = WithId & {
  image: () => GPUCopyExternalImageSource & { width: number; height: number };
  scenery: Scenery;
  fades?: boolean;
};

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

/** What a board's texture holds. */
export const BOARD_FORMAT = 'rgba8unorm';

/** Makes a store of board textures, holding none yet. */
export type Texturing = () => BoardTextures;

/** Board textures on `device`, each bound by `layout` with `sampler`, their mips filled by `halver`. */
export function createBoardTextures(
  device: GPUDevice,
  layout: GPUBindGroupLayout,
  sampler: GPUSampler,
  halver: Halver,
): BoardTextures {
  const textures = new Map<
    string,
    { texture: GPUTexture; group: GPUBindGroup }
  >();
  return {
    groupOf: ({ id, image, fades = false }) => {
      const known = textures.get(id);
      if (known !== undefined) return known.group;
      const source = image();
      const texture = device.createTexture({
        size: [source.width, source.height],
        format: BOARD_FORMAT,
        mipLevelCount: fades
          ? 1 + Math.floor(Math.log2(Math.max(source.width, source.height)))
          : 1,
        usage:
          GPUTextureUsage.TEXTURE_BINDING |
          GPUTextureUsage.COPY_DST |
          GPUTextureUsage.RENDER_ATTACHMENT,
      });
      device.queue.copyExternalImageToTexture({ source }, { texture }, [
        source.width,
        source.height,
      ]);
      if (fades) {
        const encoder = device.createCommandEncoder();
        halver(texture).fill(encoder);
        device.queue.submit([encoder.finish()]);
      }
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
}
