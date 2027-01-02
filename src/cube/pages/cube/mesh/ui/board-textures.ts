/// <reference types="@webgpu/types" />

import type { CanDispose, WithId, WithKey } from '@/kernel/shared/typings';

import { createHalver, levelsOf } from '@/gpu/shared/frame';

import type { Scenery } from '../lib/mesh';

/** Faces of one floor sharing one picture: `scenery` holds them. */
export type Pictured = WithId & { scenery: Scenery };

/** A picture drawn once per `id`, the first time the id is uploaded since an upload without it. */
export type Painted = WithId & {
  /** The picture for a `level` of the texture's mips, each half the size of the last, the whole being 0. */
  image: (
    level: number,
  ) => GPUCopyExternalImageSource & { width: number; height: number };
  /** The last level `image` draws, where halving the whole would lose what is on it; those past it are halved. */
  drawnTo?: number;
};

/** `Pictured` faces with their picture. */
export type Boards = Pictured & Painted;

export type WithBoards = { boards: readonly Boards[] };

/** The boards that hang at one instant; `key` differs whenever they do, so a frame re-uploads them only then. */
export type HungBoards = WithKey & WithBoards;

/** The boards' textures, each painted once and kept while it is shown. */
export type BoardTextures = CanDispose & {
  /** The bind group sampling a picture's texture, painted if it is not held. */
  groupOf: (picture: Painted) => GPUBindGroup;
  /**
   * Lets go of every texture whose id `kept` lacks, so a long walk holds
   * only the floors in view; one back in view is painted again.
   */
  keepOnly: (kept: ReadonlySet<string>) => void;
};

const FORMAT = 'rgba8unorm';

/** Makes a store of board textures, holding none yet. */
export type Texturing = () => BoardTextures;

/**
 * What makes stores of board textures on `device`, each texture bound by
 * `layout`. A texture has its mips, without which a pen's line far off is a row
 * of dots, and is sampled along the slant, so that the mips do not blur a sign
 * seen from the side.
 */
export function boardTexturesOn(
  device: GPUDevice,
  layout: GPUBindGroupLayout,
): Texturing {
  const halver = createHalver(device, FORMAT);
  const sampler = device.createSampler({
    magFilter: 'linear',
    minFilter: 'linear',
    mipmapFilter: 'linear',
    maxAnisotropy: 8,
  });

  const painted = ({ image, drawnTo = 0 }: Painted): GPUTexture => {
    const source = image(0);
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
    const upload = (
      level: ReturnType<Painted['image']>,
      mipLevel: number,
    ): void => {
      device.queue.copyExternalImageToTexture(
        { source: level },
        { texture, mipLevel },
        [level.width, level.height],
      );
    };
    upload(source, 0);
    const encoder = device.createCommandEncoder();
    halver(texture).fill(encoder);
    device.queue.submit([encoder.finish()]);
    for (let level = 1; level <= drawnTo; level += 1) {
      upload(image(level), level);
    }
    return texture;
  };

  return () => {
    const textures = new Map<
      string,
      { texture: GPUTexture; group: GPUBindGroup }
    >();
    return {
      groupOf: (picture) => {
        const { id } = picture;
        const known = textures.get(id);
        if (known !== undefined) return known.group;
        const texture = painted(picture);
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
