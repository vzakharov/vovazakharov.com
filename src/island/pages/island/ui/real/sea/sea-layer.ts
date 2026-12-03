import { assemble } from '@/gpu/shared/shader';

import { CASCADES, createWaveField, SEAS } from '@/nature/shared/sea';
import { HOUR_SECONDS } from '@/nature/shared/swell';

import type { FrameView } from '@/island/shared/frame';
import { cross, northAt, R } from '@/island/shared/globe';

import { SEA_IRRADIANCE } from '../../../lib/lamps';
import { linearOf } from '../../../lib/land-colour';
import { skyColour } from '../../../lib/sky-colour';
import type { RealLayerMaker } from '../tile-tenants';
import { PLANET_SEA } from './planet-sea.shader.generated';

/** The block's floats before its anchors: sky, eye, east, north. */
const ANCHORS_AT = 16;
const BLOCK_FLOATS = ANCHORS_AT + 4 * CASCADES.length;

/** `value` taken into `[0, period)`. */
const into = (value: number, period: number) =>
  ((value % period) + period) % period;

/** `view` as the sea's block holds it, written into `block`. */
function packSea(block: Float32Array, view: FrameView): void {
  const { height, day, zenith, eye } = view;
  const north = northAt(zenith);
  block.set([...linearOf(skyColour(height, day)), SEA_IRRADIANCE], 0);
  // In float64: the difference of the two squares is lost in a float32.
  block.set([R + height, 2 * R * height + height * height, 0, 0], 4);
  block.set([...cross(north, zenith), 0], 8);
  block.set([...north, 0], 12);
  for (const [index, { tileSide }] of CASCADES.entries()) {
    block.set(
      eye.map((along) => into(along, tileSide)),
      ANCHORS_AT + 4 * index,
    );
  }
}

/**
 * The sea of the real look: the wind's wave field brought to the frame's
 * moment, and the sea's sphere lit with it wherever the pixel's ray meets it.
 * The field's passes are encoded and submitted here, ahead of the frame's own
 * encoder, which `prepare` is not handed.
 */
export const planetSeaLayer: RealLayerMaker = ({
  device,
  scene,
  frameLayout,
  counts,
}) => {
  const field = createWaveField(device, SEAS);
  const compiled = device.createShaderModule({
    label: 'sea',
    code: assemble([PLANET_SEA]),
  });
  const ownLayout = device.createBindGroupLayout({
    label: 'sea',
    entries: [
      {
        binding: 0,
        visibility: GPUShaderStage.FRAGMENT,
        buffer: { type: 'uniform' },
      },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      ...[2, 3, 4].map((binding) => ({
        binding,
        visibility: GPUShaderStage.FRAGMENT,
        texture: { viewDimension: '2d-array' as const },
      })),
    ],
  });
  const { format, depthFormat, samples } = scene;
  const sphere = device.createRenderPipeline({
    label: 'sea sphere',
    layout: device.createPipelineLayout({
      bindGroupLayouts: [frameLayout, ownLayout],
    }),
    vertex: { module: compiled, entryPoint: 'seaSphereVertex' },
    fragment: {
      module: compiled,
      entryPoint: 'seaSphereFragment',
      targets: format === null ? [] : [{ format }],
    },
    depthStencil: {
      format: depthFormat,
      depthWriteEnabled: true,
      depthCompare: 'greater',
    },
    multisample: { count: samples },
  });
  const block = new Float32Array(BLOCK_FLOATS);
  const blockBuffer = device.createBuffer({
    label: 'sea block',
    size: block.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const group = device.createBindGroup({
    label: 'sea',
    layout: ownLayout,
    entries: [
      { binding: 0, resource: { buffer: blockBuffer } },
      {
        binding: 1,
        resource: device.createSampler({
          addressModeU: 'repeat',
          addressModeV: 'repeat',
          magFilter: 'linear',
          minFilter: 'linear',
          mipmapFilter: 'linear',
          maxAnisotropy: 16,
        }),
      },
      { binding: 2, resource: field.shift },
      { binding: 3, resource: field.slope },
      { binding: 4, resource: field.moment },
    ],
  });

  return {
    prepare: (view) => {
      const encoder = device.createCommandEncoder({ label: 'sea waves' });
      field.run(encoder, { seconds: into(view.seconds, HOUR_SECONDS) });
      device.queue.submit([encoder.finish()]);
      packSea(block, view);
      device.queue.writeBuffer(blockBuffer, 0, block);
      counts.uploads += 1;
      counts.uploadBytes += block.byteLength;
    },
    draw: (pass, _view, shape) => {
      if (shape !== scene) return;
      pass.setPipeline(sphere);
      pass.setBindGroup(1, group);
      pass.draw(3);
      counts.draws += 1;
    },
    dispose: () => {
      field.dispose();
      blockBuffer.destroy();
    },
  };
};
