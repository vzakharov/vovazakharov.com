/// <reference types="@webgpu/types" />

import type { CanDispose } from '@/kernel/shared/typings';

import {
  createDepthTarget,
  DEPTH_FORMAT,
  UNREPEATED,
} from '@/gpu/shared/frame';
import { assemble, type Grouped } from '@/gpu/shared/shader';
import type { Seen } from '@/gpu/shared/view';

import type { Firelit } from '../lib/firelight';
import type { Scenery } from '../lib/mesh';
import { DOORWAY_VERTICES } from '../lib/portal-frame';
import { createUniforms } from '../lib/uniforms';
import type { Boards, Texturing } from './board-textures';
import { createBoardsDrawn } from './boards-drawn';
import { type Drawn, drawnOf, drawRuns } from './drawn';
import { PORTAL_PASS } from './portal-pass.shader.generated';
import { type Programs, SCENE_TARGETS } from './programs';
import { createReflection } from './reflection';
import { beginScene, type Shot } from './scene-pass';

/** Floats of a vertex of the doorway's opening: its place. */
const CORNER_FLOATS = 3;

/**
 * What an open portal door shows a frame: the view of the rooms beyond in
 * their own frame, the doorway's opening as `doorwayOpening` gives it, and
 * the door itself in the eye's frame, which stands among them where it has
 * swung past its wall.
 */
export type Through = {
  /** The view, and the fire lighting what it sees. */
  seen: Seen & Firelit;
  opening: Float32Array<ArrayBuffer>;
  door: Scenery;
  moving: Scenery | null;
  /** The badges on who moves there. */
  badges: readonly Boards[];
};

/** One encoding of the rooms beyond: what `Through` leaves to the frame. */
type BeyondShot = Shot &
  /** The group of the frame's own uniforms, which the door is drawn by. */
  Grouped & {
    /** The frame's `Uniforms`, seen as `Through.seen`. */
    uniforms: Float32Array<ArrayBuffer>;
  };

/**
 * The rooms through a portal door, drawn as a scene of their own and laid in
 * the doorway of the scene the eye stands in.
 */
export type PortalPass = CanDispose & {
  /**
   * Replaces the rooms beyond, none for null; their floors must be prepared
   * in the air of floor `air`.
   */
  upload: (rooms: Scenery | null, air: number) => void;
  /**
   * Records the scene beyond and the passes that fill its mirrors; resolves
   * to what `lay` lays, null where no rooms are uploaded.
   */
  shoot: (
    encoder: GPUCommandEncoder,
    through: Through,
    shot: BeyondShot,
  ) => GPUTextureView | null;
  /**
   * Draws `beyond` into `pass`, a scene pass of the same size seen through
   * `viewProjection`, in the doorway `opening`.
   */
  lay: (
    pass: GPURenderPassEncoder,
    beyond: GPUTextureView,
    viewProjection: Float32Array,
    opening: Float32Array<ArrayBuffer>,
  ) => void;
};

export function createPortalPass(
  device: GPUDevice,
  uniformLayout: GPUBindGroupLayout,
  programOf: Programs['of'],
  texturing: Texturing,
): PortalPass {
  const reflection = createReflection(device);
  const depth = createDepthTarget(device);
  const uniforms = createUniforms(device, uniformLayout);
  const shader = device.createShaderModule({ code: assemble([PORTAL_PASS]) });
  const pipeline = device.createRenderPipeline({
    layout: 'auto',
    vertex: {
      module: shader,
      entryPoint: 'doorwayVertex',
      buffers: [
        {
          arrayStride: CORNER_FLOATS * 4,
          attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }],
        },
      ],
    },
    fragment: {
      module: shader,
      entryPoint: 'doorwayMain',
      targets: SCENE_TARGETS,
    },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: {
      format: DEPTH_FORMAT,
      depthWriteEnabled: true,
      depthCompare: 'greater',
    },
  });
  const doorway = device.createBuffer({
    size: 16 * 4,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const corners = device.createBuffer({
    size: DOORWAY_VERTICES * CORNER_FLOATS * 4,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });
  let rooms: Drawn | null = null;
  let door: Drawn | null = null;
  let moving: Drawn | null = null;
  let floor = 1;
  const badges = createBoardsDrawn(
    device,
    texturing(),
    (n) => programOf(n, floor).badges,
  );

  return {
    upload: (scenery, air) => {
      floor = air;
      const next =
        scenery === null
          ? null
          : drawnOf(device, scenery, (n) => programOf(n, air).faces);
      rooms?.buffer.destroy();
      rooms = next;
    },
    shoot: (encoder, through, { uniforms: data, group, ...shot }) => {
      if (rooms === null) return null;
      device.queue.writeBuffer(uniforms.buffer, 0, data);
      const stood = drawnOf(device, through.door, (n) => programOf(n).faces);
      door?.buffer.destroy();
      door = stood;
      const pass = beginScene(
        encoder,
        { ...shot, reflection, depth },
        UNREPEATED,
      );
      pass.setBindGroup(0, uniforms.group);
      drawRuns(pass, rooms);
      moving?.buffer.destroy();
      moving =
        through.moving === null
          ? null
          : drawnOf(device, through.moving, (n) => programOf(n, floor).walkers);
      badges.upload(through.badges);
      if (door !== null) {
        pass.setBindGroup(0, group);
        drawRuns(pass, door);
      }
      if (moving !== null) {
        pass.setBindGroup(0, uniforms.group);
        drawRuns(pass, moving);
        badges.draw(pass);
      }
      pass.end();
      return reflection.run(encoder, through.seen, moving !== null);
    },
    lay: (pass, beyond, viewProjection, opening) => {
      device.queue.writeBuffer(doorway, 0, Float32Array.from(viewProjection));
      device.queue.writeBuffer(corners, 0, opening);
      pass.setPipeline(pipeline);
      pass.setBindGroup(
        0,
        device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [
            { binding: 0, resource: { buffer: doorway } },
            { binding: 1, resource: beyond },
          ],
        }),
      );
      pass.setVertexBuffer(0, corners);
      pass.draw(DOORWAY_VERTICES);
    },
    dispose: () => {
      rooms?.buffer.destroy();
      door?.buffer.destroy();
      moving?.buffer.destroy();
      badges.dispose();
      reflection.dispose();
      depth.dispose();
      uniforms.buffer.destroy();
      doorway.destroy();
      corners.destroy();
    },
  };
}
