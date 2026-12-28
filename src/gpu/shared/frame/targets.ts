/// <reference types="@webgpu/types" />

import type { CanDispose, Sized } from '@/kernel/shared/typings';

/** What the scene is drawn into: light past white, and room in `a` for depth. */
export const SCENE_FORMAT: GPUTextureFormat = 'rgba16float';

/**
 * The depth a scene is tested against: a float, for a reverse-Z perspective
 * (`perspective` of `@/gpu/shared/view`) cleared to 0 and compared `greater`.
 */
export const DEPTH_FORMAT: GPUTextureFormat = 'depth32float';

/** A depth target, remade when the frame it is asked for changes size. */
export type DepthTarget = CanDispose & {
  of: (size: Sized) => GPUTextureView;
};

export function createDepthTarget(device: GPUDevice): DepthTarget {
  let made: (Sized & { texture: GPUTexture; view: GPUTextureView }) | null =
    null;
  return {
    of: ({ width, height }) => {
      if (made?.width === width && made.height === height) return made.view;
      made?.texture.destroy();
      const texture = device.createTexture({
        size: [width, height],
        format: DEPTH_FORMAT,
        usage: GPUTextureUsage.RENDER_ATTACHMENT,
      });
      made = { width, height, texture, view: texture.createView() };
      return made.view;
    },
    dispose: () => {
      made?.texture.destroy();
    },
  };
}

/** What draws into a pass somebody else began. */
export type PassDrawer = CanDispose & {
  draw: (pass: GPURenderPassEncoder) => void;
};
