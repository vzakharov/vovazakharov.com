/// <reference types="@webgpu/types" />

import type { CanDispose, Sized } from '@/kernel/shared/typings';

import { cover, type Repeat, SCENE_FORMAT, UNREPEATED } from '../frame';
import { assemble } from '../shader';
import { BLOOM_LEVELS } from './bloom-numbers';
import { BLOOM_PASS } from './bloom-pass.shader.generated';

type Level = Sized & {
  texture: GPUTexture;
  view: GPUTextureView;
  read: GPUBindGroup;
};

export type Bloom = CanDispose & {
  /**
   * Records the passes that spread the bright parts of `scene`, a `width` by
   * `height` frame, as `repeat` encodes them, and gives back the view they
   * end in.
   */
  run: (
    encoder: GPUCommandEncoder,
    scene: GPUTextureView,
    width: number,
    height: number,
    repeat?: Repeat,
  ) => GPUTextureView;
};

export function createBloom(device: GPUDevice): Bloom {
  const shader = device.createShaderModule({ code: assemble([BLOOM_PASS]) });
  const layout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
    ],
  });
  const sampler = device.createSampler({
    magFilter: 'linear',
    minFilter: 'linear',
  });
  const pipeline = (fragment: string, adds: boolean): GPURenderPipeline =>
    device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }),
      vertex: { module: shader, entryPoint: 'vertexMain' },
      fragment: {
        module: shader,
        entryPoint: fragment,
        targets: [
          {
            format: SCENE_FORMAT,
            ...(adds
              ? {
                  blend: {
                    color: { srcFactor: 'one', dstFactor: 'one' },
                    alpha: { srcFactor: 'one', dstFactor: 'one' },
                  },
                }
              : {}),
          },
        ],
      },
    });
  const bright = pipeline('bright', false);
  const down = pipeline('down', false);
  const up = pipeline('up', true);

  const reading = (view: GPUTextureView): GPUBindGroup =>
    device.createBindGroup({
      layout,
      entries: [
        { binding: 0, resource: view },
        { binding: 1, resource: sampler },
      ],
    });

  let levels: Level[] = [];
  let size = '';
  /** The scene view the first pass reads, kept while the scene's is. */
  let from: { view: GPUTextureView; read: GPUBindGroup } | null = null;

  const fit = (width: number, height: number): void => {
    const key = `${String(width)}x${String(height)}`;
    if (key === size) return;
    size = key;
    for (const { texture } of levels) texture.destroy();
    levels = Array.from({ length: BLOOM_LEVELS }, (_, level) => {
      const sized = {
        width: Math.max(1, width >> (level + 1)),
        height: Math.max(1, height >> (level + 1)),
      };
      const texture = device.createTexture({
        size: [sized.width, sized.height],
        format: SCENE_FORMAT,
        usage:
          GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      });
      const view = texture.createView();
      return { ...sized, texture, view, read: reading(view) };
    });
  };

  return {
    run: (encoder, scene, width, height, repeat = UNREPEATED) => {
      fit(width, height);
      if (from?.view !== scene) from = { view: scene, read: reading(scene) };
      const [first, ...rest] = levels;
      if (first === undefined) throw new Error('The bloom has no levels');
      const scissored = (level: Level) => ({ repeat, ...level });
      cover(encoder, bright, [from.read], first.view, {
        scissored: scissored(first),
      });
      let above = first;
      for (const level of rest) {
        cover(encoder, down, [above.read], level.view, {
          scissored: scissored(level),
        });
        above = level;
      }
      for (const level of levels.toReversed().slice(1)) {
        cover(encoder, up, [above.read], level.view, {
          keeps: true,
          scissored: scissored(level),
        });
        above = level;
      }
      return first.view;
    },
    dispose: () => {
      for (const { texture } of levels) texture.destroy();
    },
  };
}
