import { COVER } from '@/gpu/shared/frame';
import { assemble } from '@/gpu/shared/shader';

import { AIR_GROUP } from '@/nature/shared/air';

import {
  FRAME_BLOCK_BYTES,
  type Layer,
  packFrame,
  SHADE_FORMAT,
  shadeRefresh,
  type Stage,
} from '@/island/shared/frame';

import { ANCHOR_FLOATS, packAnchors } from './clouds-anchors';
import {
  cloudsCarry,
  FRONT_FORMAT,
  LIGHT_FORMAT,
  type Marcher,
} from './clouds-carry';
import { CLOUDS_MARCH } from './clouds-march.shader.generated';
import { bakeCloudNoise } from './clouds-noise';
import { CLOUDS_SHADE } from './clouds-shade.shader.generated';
import { cloudsShare } from './clouds-share';
import { CLOUDS_SHOW } from './clouds-show.shader.generated';
import { cloudWeather } from './clouds-weather';

/**
 * The clouds of the real look: a deck of cumulus and stratus between two
 * spheres around the planet and an ice cloud's sheet over it, marched at half
 * the frame's size before the scene — whole, or one pixel of each block a
 * frame with the rest carried over (`clouds-carry.ts`) — then laid over it at
 * the depth of the nearest cloud, so the land in front of them hides them at
 * full size.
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
  const anchors = new Float32Array(ANCHOR_FLOATS);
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
  // The low pass's block: the half frame's, aimed at one pixel of each block.
  const lowBuffer = device.createBuffer({
    label: 'clouds low frame',
    size: FRAME_BLOCK_BYTES,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const lowGroup = frameGroup(lowBuffer, 'clouds low frame');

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
    refresh: shadeRefresh(square === 'Near' ? 'near' : 'far'),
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

  const share = cloudsShare(globalThis.location.search);
  const carry = cloudsCarry({
    stage,
    halfGroup,
    showOf: ({ light, front }) =>
      device.createBindGroup({
        label: 'clouds show',
        layout: showLayout,
        entries: [
          { binding: 0, resource: light },
          { binding: 1, resource: front },
          { binding: 2, resource: filter },
        ],
      }),
  });
  const marchingOn =
    (encoder: GPUCommandEncoder): Marcher =>
    (into, low) => {
      if (low !== null) {
        device.queue.writeBuffer(lowBuffer, 0, low);
        counts.uploads += 1;
        counts.uploadBytes += low.byteLength;
      }
      const pass = encoder.beginRenderPass({
        label: 'clouds march',
        colorAttachments: [
          {
            view: into.light,
            clearValue: [0, 0, 0, 1],
            loadOp: 'clear',
            storeOp: 'store',
          },
          {
            view: into.front,
            clearValue: [0, 0, 0, 0],
            loadOp: 'clear',
            storeOp: 'store',
          },
        ],
      });
      pass.setPipeline(march);
      pass.setBindGroup(0, low === null ? halfGroup : lowGroup);
      pass.setBindGroup(1, marchGroup);
      pass.setBindGroup(AIR_GROUP, airGroup);
      pass.draw(3);
      pass.end();
      counts.draws += 1;
    };

  return {
    prepare: (view, encoder) => {
      const width = Math.max(1, Math.ceil(view.viewport.width / 2));
      const height = Math.max(1, Math.ceil(view.viewport.height / 2));
      weather.update(encoder, view.seconds);
      const frame = packFrame({ ...view, viewport: { width, height } });
      device.queue.writeBuffer(halfBlock, 0, frame);
      packAnchors(anchors, view);
      device.queue.writeBuffer(anchorBuffer, 0, anchors);
      counts.uploads += 2;
      counts.uploadBytes += frame.byteLength + anchors.byteLength;
      for (const { target, pipeline, refresh } of bakes) {
        if (target === undefined || !refresh(view)) continue;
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
      carry.frame(
        encoder,
        view,
        { half: frame, size: { width, height }, share: share.share() },
        marchingOn(encoder),
      );
    },
    draw: (pass, _view, shape) => {
      const shown = carry.shown();
      if (shape !== scene || shown === null) return;
      pass.setPipeline(show);
      pass.setBindGroup(1, shown);
      pass.draw(3);
      counts.draws += 1;
    },
    dispose: () => {
      noise.dispose();
      weather.dispose();
      carry.dispose();
      share.dispose();
      anchorBuffer.destroy();
      halfBlock.destroy();
      lowBuffer.destroy();
    },
  };
}
