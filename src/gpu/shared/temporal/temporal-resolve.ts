/// <reference types="@webgpu/types" />

import type { CanDispose, Sized } from '@/kernel/shared/typings';

<<<<<<< HEAD:src/gpu/shared/temporal/temporal-resolve.ts
import {
  beginRepeat,
  COVER,
  type Repeat,
  repeatsOf,
  SCENE_FORMAT,
} from '../frame';
import { assemble } from '../shader';
import { inverse, type Seen } from '../view';
import {
  type InBlock,
  jitterOf,
  lowSizeOf,
  type Share,
  shifted,
} from './phases';
import { drowsiness, installConsole } from './settings';
import { TEMPORAL_RESOLVE } from './temporal-resolve.shader.generated';
=======
import { installConsole } from '@/cube/shared/console';
import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import type { Seen } from '@/cube/shared/lib/vec';
import { assemble } from '@/cube/shared/shader';

import { inverse } from '../lib/matrix';
import { SCENE_FORMAT } from './bloom';
import { COVER } from './cover.shader.generated';
import { jitterOf, lowSizeOf, type Share, shifted } from './drowsy-phases';
import { DROWSY_RESOLVE } from './drowsy-resolve.shader.generated';
import { drowsiness } from './drowsy-settings';
import { beginRepeat, type Repeat, repeatsOf } from './slowdown';
>>>>>>> origin/main:src/cube/pages/cube/ui/drowsy-eye.ts

/** What each pixel's trust in its history is kept as. */
const TRUST_FORMAT: GPUTextureFormat = 'r16float';

/** Floats of `temporal-resolve.wgsl`'s `Resolve`: two matrices, three vectors. */
const RESOLVE_FLOATS = 16 + 16 + 4 + 4 + 4;

/**
 * A size, the share of full pixels per low pixel each way, and `drawing`,
 * what the low pass draws, as the caller names it.
 */
type Portioned<D extends string> = Sized & { share: Share; drawing: D };

/** A frame's low pass: its size, and the view it draws through. */
type LowPass<D extends string> = Portioned<D> & {
  /** A view-projection of the full frame as the low pass draws through it. */
  shift: (viewProjection: Float32Array) => Float32Array;
};

/** What a scene's frames measure that the resolve reads them by. */
type Resolving = {
  /** How many metres one unit of the frame's space is. */
  unitMetres: number;
  /** The metres the scene writes the sky at, which no surface is beyond. */
  skyMetres: number;
  /** The global the settings' console is put on the page as. */
  consoleName: string;
  /** The drowsiness the resolve starts at, 0 to 1, which the console may change. */
  drowsiness: number;
};

/**
<<<<<<< HEAD:src/gpu/shared/temporal/temporal-resolve.ts
 * The full frame rebuilt from a low pass that draws one pixel in share×share
 * and from the frames before, set from the browser's console as long as it
 * lives: off, every frame is drawn whole and no history is held. `D` names
 * what a low pass draws; a change of it starts the history afresh.
=======
 * The drowsy eye, set from the browser's console through `cube` for as long
 * as it lives: off, every frame is drawn whole and no history is held.
>>>>>>> origin/main:src/cube/pages/cube/ui/drowsy-eye.ts
 */
export type TemporalResolve<D extends string> = CanDispose & {
  /** How each stage of the next frame is encoded under the slowdown. */
  repeats: () => readonly Repeat[];
  /**
   * How far the lens darkens the frame `lowPass` started: 0 where it is
   * drawn whole.
   */
  vignette: () => number;
  /**
   * Starts a `full` frame: its low pass, drawing `drawing`, or null where the
   * frame is drawn whole: set so, or with no `drawing` asked.
   */
  lowPass: (full: Sized, drawing: D | null) => LowPass<D> | null;
  /**
   * Records the resolve of `lit`, the frame's low pass, into the history,
   * the frame seen whole as `seen`, and gives back the full frame it makes.
   * `stamp` is written by its last encoding.
   */
  resolve: (
    encoder: GPUCommandEncoder,
    lit: GPUTextureView,
    seen: Seen,
    stamp?: GPURenderPassTimestampWrites,
  ) => GPUTextureView;
};

/** Two frames of light and trust, one read while the other is written. */
type History<D extends string> = Portioned<D> &
  CanDispose & {
    light: readonly [GPUTextureView, GPUTextureView];
    trust: readonly [GPUTextureView, GPUTextureView];
  };

/** `view` as a target the pass clears and keeps. */
const cleared = (view: GPUTextureView): GPURenderPassColorAttachment => ({
  view,
  loadOp: 'clear',
  storeOp: 'store',
});

<<<<<<< HEAD:src/gpu/shared/temporal/temporal-resolve.ts
export function createTemporalResolve<D extends string>(
  device: GPUDevice,
  { unitMetres, skyMetres, consoleName, drowsiness: start }: Resolving,
): TemporalResolve<D> {
  const { settings, console: knobs } = drowsiness(start);
  const installed = installConsole(knobs, consoleName);
=======
export function createDrowsyEye(device: GPUDevice): DrowsyEye {
  const { settings, console: knobs } = drowsiness();
  const installed = installConsole({
    ...knobs,
    /** The commit the page was built from, telling a tab open since an older deploy apart. */
    build: () => process.env.NEXT_PUBLIC_COMMIT ?? 'dev',
  });
>>>>>>> origin/main:src/cube/pages/cube/ui/drowsy-eye.ts
  const shader = device.createShaderModule({
    code: assemble([TEMPORAL_RESOLVE, COVER]),
  });
  const pipeline = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: shader, entryPoint: 'coverVertex' },
    fragment: {
      module: shader,
      entryPoint: 'resolveMain',
      targets: [{ format: SCENE_FORMAT }, { format: TRUST_FORMAT }],
    },
  });
  const linear = device.createSampler({
    magFilter: 'linear',
    minFilter: 'linear',
  });
  const uniforms = device.createBuffer({
    size: RESOLVE_FLOATS * 4,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });

  let history: History<D> | null = null;
  /** Which of the history's two frames holds the last one. */
  let last: 0 | 1 = 0;
  /** The view-projection the last frame was resolved through; null for none. */
  let previous: Float32Array | null = null;
  let frame = 0;
  /** The pixel of each block the frame under way draws fresh. */
  let jitter: InBlock = [0, 0];
  /** The bind groups reading `lit` and each of the history's frames. */
  let reading: {
    lit: GPUTextureView;
    of: History<D>;
    groups: readonly [GPUBindGroup, GPUBindGroup];
  } | null = null;

  const drop = (): void => {
    history?.dispose();
    history = null;
    previous = null;
    reading = null;
  };

  const historyOf = (
    { width, height }: Sized,
    share: Share,
    drawing: D,
  ): History<D> => {
    // A history of one thing drawn shows what another does not, so a change
    // of what is drawn starts afresh.
    if (
      history?.width === width &&
      history.height === height &&
      history.share === share &&
      history.drawing === drawing
    ) {
      return history;
    }
    drop();
    const target = (format: GPUTextureFormat): GPUTexture =>
      device.createTexture({
        size: [width, height],
        format,
        usage:
          GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      });
    const textures = [
      target(SCENE_FORMAT),
      target(SCENE_FORMAT),
      target(TRUST_FORMAT),
      target(TRUST_FORMAT),
    ];
    const [light0, light1, trust0, trust1] = textures.map((texture) =>
      texture.createView(),
    );
    if (!light0 || !light1 || !trust0 || !trust1) {
      throw new Error('The history has fewer frames than it was made with');
    }
    history = {
      width,
      height,
      share,
      drawing,
      dispose: () => {
        for (const texture of textures) texture.destroy();
      },
      light: [light0, light1],
      trust: [trust0, trust1],
    };
    return history;
  };

  const groupsOf = (
    lit: GPUTextureView,
    of: History<D>,
  ): readonly [GPUBindGroup, GPUBindGroup] => {
    if (reading?.lit === lit && reading.of === of) return reading.groups;
    const group = (index: 0 | 1): GPUBindGroup =>
      device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: uniforms } },
          { binding: 1, resource: lit },
          { binding: 2, resource: of.light[index] },
          { binding: 3, resource: of.trust[index] },
          { binding: 4, resource: linear },
        ],
      });
    reading = { lit, of, groups: [group(0), group(1)] };
    return reading.groups;
  };

  return {
    repeats: () => repeatsOf(settings().slowdown),
    // The history is held exactly while a low pass draws.
    vignette: () => (history === null ? 0 : settings().vignette),
    lowPass: (full, drawing) => {
      const { drowsy, share } = settings();
      if (!drowsy || drawing === null) {
        drop();
        return null;
      }
      historyOf(full, share, drawing);
      jitter = jitterOf(share, frame);
      frame += 1;
      const low = lowSizeOf(full, share);
      const at = jitter;
      return {
        ...low,
        share,
        drawing,
        shift: (viewProjection) =>
          shifted(viewProjection, at, full, low, share),
      };
    },
    resolve: (encoder, lit, { viewProjection, eye }, stamp) => {
      if (history === null) {
        throw new Error('The resolve is asked for a frame it did not start');
      }
      const { width, height, share, light, trust } = history;
      const data = new Float32Array(RESOLVE_FLOATS);
      data.set(inverse(viewProjection), 0);
      data.set(previous ?? viewProjection, 16);
      data.set([...eye, unitMetres], 32);
      data.set([width, height, share, settings().drowsiness], 36);
      data.set([...jitter, previous === null ? 0 : 1, skyMetres], 40);
      device.queue.writeBuffer(uniforms, 0, data);
      const next = last === 0 ? 1 : 0;
      const group = groupsOf(lit, history)[last];
      for (const repeat of repeatsOf(settings().slowdown)) {
        const pass = beginRepeat(
          encoder,
          {
            colorAttachments: [cleared(light[next]), cleared(trust[next])],
            ...(stamp === undefined ? {} : { timestampWrites: stamp }),
          },
          repeat,
          { width, height },
        );
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, group);
        pass.draw(3);
        pass.end();
      }
      previous = Float32Array.from(viewProjection);
      last = next;
      return light[next];
    },
    dispose: () => {
      installed.dispose();
      drop();
      uniforms.destroy();
    },
  };
}
