/// <reference types="@webgpu/types" />

import type { CanDispose } from '@/kernel/shared/typings';

<<<<<<< HEAD:src/cube/widgets/outdoors/scene/ui/outdoors.ts
import {
  OUTDOOR_FRAME_FLOATS,
  packOutdoorFrame,
} from '@/nature/shared/outdoors';

import { compiled } from '@/cube/shared/shader';
=======
import { compiled } from '@/gpu/shared/shader';
>>>>>>> ac0b87e85c0efc76de07ce43248f0490204d708e:src/cube/widgets/outdoors/scene/layer/ui/outdoors.ts

import { CUBE_STATE_FLOATS, packCubeState } from '../../stage';
import { outdoorSource } from '../lib/outdoor-shaders';
import {
  type LayerMaker,
  type LayerName,
  LAYERS,
  type OutdoorKit,
  type OutdoorLayer,
  type Prepare,
} from './outdoor-layer';
import { sandLayer } from './sand-layer';
import { seaLayer } from './sea-layer';
import { shellLayer } from './shell-layer';
import { skyLayer } from './sky-layer';

const MAKERS: Record<LayerName, LayerMaker> = {
  sky: skyLayer,
  sand: sandLayer,
  shell: shellLayer,
  sea: seaLayer,
};

/** The layers the rooms are drawn over, and the ones drawn over the rooms. */
const BEHIND = LAYERS.filter((name) => name !== 'sea');
const OVER = LAYERS.filter((name) => name === 'sea');

/** The outside, drawn into the frames that show it. */
export type Outdoors = CanDispose & {
  /** Records every layer's own passes for a frame seen as `frame`. */
  prepare: Prepare;
  /** Draws into the scene pass what lies behind the rooms; group 0 is left its own. */
  behind: (pass: GPURenderPassEncoder) => void;
  /** Draws into the scene pass what lies over the rooms. */
  over: (pass: GPURenderPassEncoder) => void;
};

/** The scene pass the outside draws into: its colour targets and its depth. */
export type ScenePass = {
  targets: GPUColorTargetState[];
  depthFormat: GPUTextureFormat;
};

/**
 * The outside's layers on `device`, drawn into `scene`, each made and its
 * shaders compiled; rejects with the compiler's words on one that does not
 * compile.
 */
export async function createOutdoors(
  device: GPUDevice,
  { targets, depthFormat }: ScenePass,
): Promise<Outdoors> {
  const frame = device.createBuffer({
    size: OUTDOOR_FRAME_FLOATS * 4,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const state = device.createBuffer({
    size: CUBE_STATE_FLOATS * 4,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const blocks = [frame, state];
  const layout = device.createBindGroupLayout({
    entries: blocks.map((_, binding) => ({
      binding,
      visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
      buffer: {},
    })),
  });
  const group = device.createBindGroup({
    layout,
    entries: blocks.map((buffer, binding) => ({
      binding,
      resource: { buffer },
    })),
  });

  const kit: OutdoorKit = {
    device,
    layout,
    group,
    shader: async (label, roots) =>
      compiled(device, `The outdoor ${label} shader`, outdoorSource(roots)),
    pipeline: async ({
      label,
      module,
      depth,
      vertex = 'vertexMain',
      fragment = 'fragmentMain',
      buffers = [],
      groups = [],
      cullMode = 'back',
    }) =>
      device.createRenderPipelineAsync({
        label,
        layout: device.createPipelineLayout({
          bindGroupLayouts: [layout, ...groups],
        }),
        vertex: { module, entryPoint: vertex, buffers },
        fragment: { module, entryPoint: fragment, targets },
        primitive: { topology: 'triangle-list', cullMode },
        depthStencil: {
          format: depthFormat,
          depthWriteEnabled: depth === 'solid',
          depthCompare: depth === 'solid' ? 'greater' : 'always',
        },
      }),
  };

  const made = await Promise.all(
    LAYERS.map(async (name) => [name, await MAKERS[name](kit)] as const),
  );
  const layers = new Map<LayerName, OutdoorLayer>(made);
  const draw = (pass: GPURenderPassEncoder, names: readonly LayerName[]) => {
    pass.setBindGroup(0, group);
    for (const name of names) layers.get(name)?.draw(pass);
  };

  return {
    prepare: (encoder, seen, detail) => {
      device.queue.writeBuffer(frame, 0, packOutdoorFrame(seen));
      device.queue.writeBuffer(state, 0, packCubeState(seen));
      for (const layer of layers.values()) {
        layer.prepare?.(encoder, seen, detail);
      }
    },
    behind: (pass) => {
      draw(pass, BEHIND);
    },
    over: (pass) => {
      draw(pass, OVER);
    },
    dispose: () => {
      for (const layer of layers.values()) layer.dispose();
      frame.destroy();
      state.destroy();
    },
  };
}
