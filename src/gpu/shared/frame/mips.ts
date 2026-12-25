/// <reference types="@webgpu/types" />

import { assemble } from '../shader';
import { cover } from './cover';
import { COVER } from './cover.shader.generated';
import { HALVE_PASS } from './halve-pass.shader.generated';
import { type Repeat, UNREPEATED } from './repeat';

/** The level above, halved, for the chain's next level. */
const HALVE_SHADER = assemble([HALVE_PASS, COVER]);

/** A texture's mip levels, each viewed alone, the first the one drawn into. */
export type MipChain = {
  levels: GPUTextureView[];
  /**
   * Records the passes that fill each level but the first from the one
   * above, as `repeat` encodes them.
   */
  fill: (encoder: GPUCommandEncoder, repeat?: Repeat) => void;
};

/** How many levels take a texture `width` by `height` down to a single texel. */
export const levelsOf = (width: number, height: number): number =>
  1 + Math.floor(Math.log2(Math.max(width, height)));

/** `texture`'s chain; the texture must be a render attachment of `format`. */
export type Halver = (texture: GPUTexture) => MipChain;

/** How many mip levels a texture `width` by `height` has, down to one texel. */
export const levelsOf = (width: number, height: number): number =>
  Math.floor(Math.log2(Math.max(width, height))) + 1;

/** Halves textures of `format` down their mips, a bilinear tap a texel. */
export function createHalver(
  device: GPUDevice,
  format: GPUTextureFormat,
): Halver {
  const shader = device.createShaderModule({ code: HALVE_SHADER });
  const halve = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: shader, entryPoint: 'coverVertex' },
    fragment: {
      module: shader,
      entryPoint: 'halveMain',
      targets: [{ format }],
    },
  });
  const linear = device.createSampler({
    magFilter: 'linear',
    minFilter: 'linear',
  });
  return (texture) => {
    const levels = Array.from({ length: texture.mipLevelCount }, (_, level) =>
      texture.createView({ baseMipLevel: level, mipLevelCount: 1 }),
    );
    const halving = levels.slice(1).map((into, index) => ({
      into,
      width: Math.max(1, texture.width >> (index + 1)),
      height: Math.max(1, texture.height >> (index + 1)),
      read: device.createBindGroup({
        layout: halve.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: levels[index] ?? into },
          { binding: 1, resource: linear },
        ],
      }),
    }));
    return {
      levels,
      fill: (encoder, repeat = UNREPEATED) => {
        for (const { into, read, width, height } of halving) {
          cover(encoder, halve, [read], into, {
            scissored: { repeat, width, height },
          });
        }
      },
    };
  };
}
