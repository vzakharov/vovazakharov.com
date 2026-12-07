import type { CanDispose, Sized } from '@/kernel/shared/typings';

import { COVER } from '@/gpu/shared/frame';
import { assemble } from '@/gpu/shared/shader';

import { AIR_GROUP } from '@/nature/shared/air';

import {
  FRAME_BLOCK_BYTES,
  type FrameView,
  type Layer,
  packFrame,
  SHADE_FORMAT,
  type Stage,
} from '@/island/shared/frame';

import { CLOUDS_MARCH } from './clouds-march.shader.generated';
import { bakeCloudNoise } from './clouds-noise';
import { ANCHORED, PERIODS, WIND } from './clouds-numbers';
import { CLOUDS_SHADE } from './clouds-shade.shader.generated';
import { CLOUDS_SHOW } from './clouds-show.shader.generated';
import { cloudWeather } from './clouds-weather';

/** The march's target, light and what it lets through. */
const LIGHT_FORMAT = 'rgba16float';
/** The march's other target, metres to the nearest cloud. */
const FRONT_FORMAT = 'r32float';

/** `value` taken into `[0, period)`. */
const into = (value: number, period: number) =>
  ((value % period) + period) % period;

/** The bends stand still; the clouds they bend drift with the wind. */
const DRIFTING: ReadonlySet<(typeof ANCHORED)[number]> = new Set([
  'body',
  'swell',
  'fine',
]);

/**
 * The block for `view`: where the eye lies on each period, then the eye
 * itself drifted against the wind.
 */
function packAnchors(block: Float32Array, { eye, seconds }: FrameView): void {
  const [x, y, z] = eye;
  const [windX, windY, windZ] = WIND;
  for (const [index, name] of ANCHORED.entries()) {
    const drift = DRIFTING.has(name) ? seconds : 0;
    const period = PERIODS[name];
    block.set(
      [
        into(x - windX * drift, period),
        into(y - windY * drift, period),
        into(z - windZ * drift, period),
      ],
      4 * index,
    );
  }
  block.set(
    [x - windX * seconds, y - windY * seconds, z - windZ * seconds],
    4 * ANCHORED.length,
  );
}

/** The march's two targets at half the frame's size, and the show's group over them. */
type HalfFrame = Readonly<Sized> &
  CanDispose & {
    readonly light: GPUTextureView;
    readonly front: GPUTextureView;
    readonly show: GPUBindGroup;
  };

/**
 * The clouds of the real look: a deck of cumulus and stratus between two
 * spheres around the planet and an ice cloud's sheet over it, marched at half
 * the frame's size before the scene, then laid over it at the depth of the
 * nearest cloud, so the land in front of them hides them at full size.
 */
export function cloudsLayer(stage: Stage): Layer {
  const { device, scene, frameLayout, airLayout, airGroup, counts } = stage;
  const { blockLayout, frameGroup, shadeTargets } = stage;
  const noise = bakeCloudNoise(device);
  const weather = cloudWeather(device);
  const fragment = GPUShaderStage.FRAGMENT;
  const marchLayout = device.createBindGroupLayout({
    label: 'clouds march',
    entries: [
      { binding: 0, visibility: fragment, buffer: { type: 'uniform' } },
      { binding: 1, visibility: fragment, sampler: {} },
      ...[2, 3].map((binding) => ({
        binding,
        visibility: fragment,
        texture: { viewDimension: '3d' as const },
      })),
      ...[4, 5].map((binding) => ({
        binding,
        visibility: fragment,
        texture: { viewDimension: 'cube' as const },
      })),
    ],
  });
  const marchModule = device.createShaderModule({
    label: 'clouds march',
    code: assemble([COVER, CLOUDS_MARCH]),
  });
  const march = device.createRenderPipeline({
    label: 'clouds march',
    layout: device.createPipelineLayout({
      bindGroupLayouts: [frameLayout, marchLayout, airLayout],
    }),
    vertex: { module: marchModule, entryPoint: 'coverVertex' },
    fragment: {
      module: marchModule,
      entryPoint: 'cloudsMarchFragment',
      targets: [{ format: LIGHT_FORMAT }, { format: FRONT_FORMAT }],
    },
  });
  const anchors = new Float32Array(4 * (ANCHORED.length + 1));
  const anchorBuffer = device.createBuffer({
    label: 'clouds block',
    size: anchors.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const marchGroup = device.createBindGroup({
    label: 'clouds march',
    layout: marchLayout,
    entries: [
      { binding: 0, resource: { buffer: anchorBuffer } },
      {
        binding: 1,
        resource: device.createSampler({
          addressModeU: 'repeat',
          addressModeV: 'repeat',
          addressModeW: 'repeat',
          magFilter: 'linear',
          minFilter: 'linear',
          mipmapFilter: 'linear',
        }),
      },
      { binding: 2, resource: noise.shape },
      { binding: 3, resource: noise.detail },
      ...weather.views.map((resource, k) => ({ binding: 4 + k, resource })),
    ],
  });
  // The march's own frame block: the eye's, at the half size it draws at.
  const halfBlock = device.createBuffer({
    label: 'clouds frame',
    size: FRAME_BLOCK_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const halfGroup = frameGroup(halfBlock, 'clouds frame');

  // The shade map, baked from the same block: where it lies depends on the
  // eye alone, not on the size of the frame.
  const blockGroup = device.createBindGroup({
    label: 'clouds shade',
    layout: blockLayout,
    entries: [{ binding: 0, resource: { buffer: halfBlock } }],
  });
  const shadeModule = device.createShaderModule({
    label: 'clouds shade',
    code: assemble([COVER, CLOUDS_SHADE]),
  });
  const shadeLayout = device.createPipelineLayout({
    bindGroupLayouts: [blockLayout, marchLayout],
  });
  const bakes = ['Near', 'Far'].map((square, layer) => ({
    target: shadeTargets[layer],
    pipeline: device.createRenderPipeline({
      label: `clouds shade ${square}`,
      layout: shadeLayout,
      vertex: { module: shadeModule, entryPoint: 'coverVertex' },
      fragment: {
        module: shadeModule,
        entryPoint: `cloudsShade${square}Fragment`,
        targets: [{ format: SHADE_FORMAT }],
      },
    }),
  }));

  const showLayout = device.createBindGroupLayout({
    label: 'clouds show',
    entries: [
      { binding: 0, visibility: fragment, texture: { sampleType: 'float' } },
      {
        binding: 1,
        visibility: fragment,
        texture: { sampleType: 'unfilterable-float' },
      },
      { binding: 2, visibility: fragment, sampler: {} },
    ],
  });
  const showModule = device.createShaderModule({
    label: 'clouds show',
    code: assemble([COVER, CLOUDS_SHOW]),
  });
  const { format, depthFormat, samples } = scene;
  const show = device.createRenderPipeline({
    label: 'clouds show',
    layout: device.createPipelineLayout({
      bindGroupLayouts: [frameLayout, showLayout, airLayout],
    }),
    vertex: { module: showModule, entryPoint: 'coverVertex' },
    fragment: {
      module: showModule,
      entryPoint: 'cloudsShowFragment',
      // The light comes premultiplied, its alpha what it lets through.
      targets:
        format === null
          ? []
          : [
              {
                format,
                blend: {
                  color: { srcFactor: 'one', dstFactor: 'src-alpha' },
                  alpha: { srcFactor: 'zero', dstFactor: 'one' },
                },
              },
            ],
    },
    depthStencil: {
      format: depthFormat,
      depthWriteEnabled: false,
      depthCompare: 'greater',
    },
    multisample: { count: samples },
  });
  const filter = device.createSampler({
    magFilter: 'linear',
    minFilter: 'linear',
  });

  let half: HalfFrame | null = null;
  const halfFor = (width: number, height: number): HalfFrame => {
    if (half !== null && half.width === width && half.height === height) {
      return half;
    }
    half?.dispose();
    const target = (label: string, texelFormat: GPUTextureFormat) =>
      device.createTexture({
        label,
        size: [width, height],
        format: texelFormat,
        usage:
          GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      });
    const lightTexture = target('clouds light', LIGHT_FORMAT);
    const frontTexture = target('clouds front', FRONT_FORMAT);
    const light = lightTexture.createView();
    const front = frontTexture.createView();
    half = {
      width,
      height,
      light,
      front,
      show: device.createBindGroup({
        label: 'clouds show',
        layout: showLayout,
        entries: [
          { binding: 0, resource: light },
          { binding: 1, resource: front },
          { binding: 2, resource: filter },
        ],
      }),
      dispose: () => {
        lightTexture.destroy();
        frontTexture.destroy();
      },
    };
    return half;
  };

  return {
    prepare: (view, encoder) => {
      const width = Math.max(1, Math.ceil(view.viewport.width / 2));
      const height = Math.max(1, Math.ceil(view.viewport.height / 2));
      const targets = halfFor(width, height);
      weather.update(encoder, view.seconds);
      const frame = packFrame({ ...view, viewport: { width, height } });
      device.queue.writeBuffer(halfBlock, 0, frame);
      packAnchors(anchors, view);
      device.queue.writeBuffer(anchorBuffer, 0, anchors);
      counts.uploads += 2;
      counts.uploadBytes += frame.byteLength + anchors.byteLength;
      for (const { target, pipeline } of bakes) {
        if (target === undefined) continue;
        const bake = encoder.beginRenderPass({
          label: 'clouds shade',
          colorAttachments: [
            { view: target, loadOp: 'clear', storeOp: 'store' },
          ],
        });
        bake.setPipeline(pipeline);
        bake.setBindGroup(0, blockGroup);
        bake.setBindGroup(1, marchGroup);
        bake.draw(3);
        bake.end();
        counts.draws += 1;
      }
      const pass = encoder.beginRenderPass({
        label: 'clouds march',
        colorAttachments: [
          {
            view: targets.light,
            clearValue: [0, 0, 0, 1],
            loadOp: 'clear',
            storeOp: 'store',
          },
          {
            view: targets.front,
            clearValue: [0, 0, 0, 0],
            loadOp: 'clear',
            storeOp: 'store',
          },
        ],
      });
      pass.setPipeline(march);
      pass.setBindGroup(0, halfGroup);
      pass.setBindGroup(1, marchGroup);
      pass.setBindGroup(AIR_GROUP, airGroup);
      pass.draw(3);
      pass.end();
      counts.draws += 1;
    },
    draw: (pass, _view, shape) => {
      if (shape !== scene || half === null) return;
      pass.setPipeline(show);
      pass.setBindGroup(1, half.show);
      pass.draw(3);
      counts.draws += 1;
    },
    dispose: () => {
      noise.dispose();
      weather.dispose();
      half?.dispose();
      anchorBuffer.destroy();
      halfBlock.destroy();
    },
  };
}
