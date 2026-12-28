/// <reference types="@webgpu/types" />

import type { Sized } from '@/kernel/shared/typings';

import { beginRepeat, type DepthTarget, type Repeat } from '@/gpu/shared/frame';

import type { Rgb } from '@/cube/shared/lib/colour';

import type { Reflection } from '../../reflection';

/** How far off the scene's `a` says the air is, where no face is drawn. */
const NOWHERE = 1e4;

/** Scene light where no face is drawn, as the faces are lit. */
export type Cleared = { clear: Rgb };

/** A scene drawn at `size`, its light cleared to `clear`. */
export type Shot = Cleared & { size: Sized };

/** One encoding of a scene pass: where it draws, and what it is stamped by. */
type SceneShot = Shot & {
  reflection: Reflection;
  depth: DepthTarget;
  stamp?: GPURenderPassTimestampWrites | undefined;
};

/**
 * Begins `repeat`'s encoding of a scene pass into `reflection`'s targets at
 * `size`: the light cleared to `clear` and the air's distance, every mirror
 * to none, the depth to the far plane.
 */
export function beginScene(
  encoder: GPUCommandEncoder,
  { reflection, depth, clear: [r, g, b], size, stamp }: SceneShot,
  repeat: Repeat,
): GPURenderPassEncoder {
  return beginRepeat(
    encoder,
    {
      colorAttachments: reflection.attachments(size.width, size.height, {
        r,
        g,
        b,
        a: NOWHERE,
      }),
      depthStencilAttachment: {
        view: depth.of(size),
        depthClearValue: 0,
        depthLoadOp: 'clear',
        depthStoreOp: 'discard',
      },
      ...(stamp === undefined ? {} : { timestampWrites: stamp }),
    },
    repeat,
    size,
  );
}
