/// <reference types="@webgpu/types" />

import { pick } from '@/kernel/shared/lib/collections';
import { asError } from '@/kernel/shared/lib/error-class';
import type { CanDispose } from '@/kernel/shared/typings';

import { createBloom } from '@/gpu/shared/bloom';
import {
  cover,
  createDepthTarget,
  createPassTimer,
  encodeRepeats,
  type Timed,
  type TimedGpu,
  timedOf,
} from '@/gpu/shared/frame';
import { createTemporalResolve } from '@/gpu/shared/temporal';
import { inverse, type Seen } from '@/gpu/shared/view';

import type { SeenAt } from '@/nature/shared/lib/seen';

import { CONSOLE_NAME, installConsole } from '@/cube/shared/console';
import { SUN_DIR } from '@/cube/shared/cube-boundary';
import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import type { Laddered } from '@/cube/entities/island';
import { METRO_FLOOR } from '@/cube/entities/world';
import { SKY_METRES } from '@/cube/widgets/outdoors';

import {
  createUniforms,
  type OutsideLens,
  type SeenBy,
  uniformsOf,
  type WithFlood,
} from '../../../lens';
import { boardTexturesOn } from '../../../mesh';
import type { WithTrains } from '../../../trains';
import { createGlasses } from '../../glasses';
import { inkingOn } from '../../ink';
import {
  beginScene,
  type Cleared,
  createPrograms,
  type Preparing,
  type SourceOf,
} from '../../programs';
import { createReflection } from '../../reflection';
import { trainingOn } from '../../trains';
import { watchLoss } from './device-loss';
import { FRAME_STAGES, type FrameStage } from './frame-stages';
import { outsideOnce } from './outside';
import { createPortalPass, type PortalPass, type Through } from './portal-pass';
import { createStage, type Stage } from './stage';
import { createUnderlay } from './underlay';

/** What one frame is seen from and when, and what shows where nothing is. */
type Shot = SeenAt &
  SeenBy &
  WithFlood &
  WithTrains &
  Cleared & {
    /**
     * The lens the frame is seen through: a floor's, which must be prepared, or
     * the outside's as it is set for this frame, the outside prepared.
     */
    lens: number | OutsideLens;
    /**
     * The same view of the world frame, where the frame shows the outside, which
     * must be prepared; null where it shows the cube's inside alone.
     */
    outdoors: (Seen & Laddered) | null;
    /** The share of the screen's own resolution the canvas holds, 1 at most. */
    detail: number;
    /** Whether the body is out of doors, waking: the rooms then drowse too. */
    waking: boolean;
    /**
     * What the open portal door shows, its rooms uploaded; null where none
     * does. A drowsy eye sees none.
     */
    through: Through | null;
    /** The rooms drawn: one that `stage` made, or, where none is given, the renderer's own. */
    stage?: Stage;
  };

/**
 * What a low pass draws: the whole frame, or the outside alone, the rooms
 * then drawn whole over its resolve.
 */
type Drowsing = 'all' | 'outside';

/** What draws frames until it is disposed, timing them where the GPU can. */
export type Drawing = CanDispose & Timed<FrameStage>;

export type Renderer = Drawing &
  TimedGpu<FrameStage> &
  Preparing & {
    /** The rooms drawn where a shot names no others. */
    own: Stage;
    /** Another stage, empty, for whoever asks to dispose of. */
    stage: () => Stage;
    /** Replaces the rooms through a portal door, as `PortalPass.upload` has it. */
    uploadBeyond: PortalPass['upload'];
    /**
     * Resolves once the outside can be drawn and seen through its own lens;
     * rejects with the compiler's words on a shader that does not compile.
     */
    prepareOutside: () => Promise<void>;
    draw: (shot: Shot) => void;
    /** Resolves once the GPU has finished every frame submitted so far. */
    drawn: () => Promise<void>;
    /** The adapter's vendor and architecture. */
    readonly adapter: string;
  };

/**
 * A WebGPU renderer over `canvas`, or null where the browser has no WebGPU
 * or no adapter for it. Each floor is drawn by its own shader, `sourceOf` its
 * WGSL, compiled the first time the floor is prepared. `onLost` hears the
 * device going away.
 */
export async function createRenderer(
  canvas: HTMLCanvasElement,
  sourceOf: SourceOf,
  onLost: (error: Error) => void,
): Promise<Renderer | null> {
  if (!('gpu' in navigator)) return null;
  const adapter = await navigator.gpu.requestAdapter();
  if (adapter === null) return null;
  const timed = adapter.features.has('timestamp-query');
  const device = await adapter.requestDevice({
    requiredFeatures: timed ? ['timestamp-query'] : [],
  });
  watchLoss(device, onLost).catch((error: unknown) => {
    onLost(asError(error));
  });
  const timer = timed ? createPassTimer(device, FRAME_STAGES, onLost) : null;
  const context = canvas.getContext('webgpu');
  if (context === null) return null;
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: 'opaque' });

  const programs = createPrograms(device, format, sourceOf);
  const { layouts, prepare, outsideLens, of: programOf } = programs;
  const outside = outsideOnce(device, outsideLens);

  /** The frame's uniforms, as the lens reads them and as the low pass does. */
  const wholeUniforms = createUniforms(device, layouts.uniform);
  const lowUniforms = createUniforms(device, layouts.uniform);
  const sampler = device.createSampler({
    magFilter: 'linear',
    minFilter: 'linear',
    mipmapFilter: 'linear',
  });
  const texturing = boardTexturesOn(device, layouts.board);
  const inking = inkingOn(device, layouts.uniform, onLost);
  const training = trainingOn(device, layouts, texturing);
  const stage = (): Stage =>
    createStage(
      device,
      programOf,
      texturing,
      createGlasses(device, programs, sampler, onLost),
      inking(),
      training.open(),
    );
  const own = stage();
  const bloom = createBloom(device);
  /** The scene pass's targets, and the rooms' drawn whole over the outside. */
  const reflection = createReflection(device);
  const sharp = createReflection(device);
  const depth = createDepthTarget(device);
  const sharpDepth = createDepthTarget(device);
  const underlay = createUnderlay(device);
  const portal = createPortalPass(
    device,
    layouts.uniform,
    programOf,
    texturing,
    inking(),
    training.open(),
  );
  const drowsy = createTemporalResolve<Drowsing>(device, {
    unitMetres: ROOM_METRES,
    skyMetres: SKY_METRES,
    consoleName: CONSOLE_NAME,
    drowsiness: 1,
  });
  const commit = installConsole({
    /** The commit the page was built from, telling a tab open since an older deploy apart. */
    build: () => process.env.NEXT_PUBLIC_COMMIT ?? 'dev',
  });

  return {
    adapter: `${adapter.info.vendor} ${adapter.info.architecture}`.trim(),
    prepare: async (floors, air) => {
      await Promise.all([
        prepare(floors, air),
        floors.includes(METRO_FLOOR) ? training.prepare() : null,
      ]);
    },
    own,
    stage,
    uploadBeyond: portal.upload,
    prepareOutside: outside.prepare,
    draw: ({
      viewProjection,
      eye,
      clear,
      lens,
      outdoors,
      detail,
      waking,
      through,
      fire,
      seconds,
      hour,
      handLight,
      absorbed,
      lamps,
      bulbs,
      trains,
      flood,
      stage: rooms = own,
    }) => {
      const full = pick(canvas, 'width', 'height');
      // Out of doors the eye wakes on all it sees; indoors only the outside,
      // through the doorway, is drowsy.
      const drowsing: Drowsing | null =
        outdoors === null ? null : waking ? 'all' : 'outside';
      const low = drowsy.lowPass(full, drowsing);
      // The size the scene and mirrors are drawn at, and the view they are
      // drawn through: the low pass's where the eye is drowsy.
      const drawn = low ?? full;
      const shift = (m: Float32Array): Float32Array => low?.shift(m) ?? m;
      const throughFloor = typeof lens === 'number';
      const lensOutside = throughFloor ? null : lens;
      const clock = { seconds, hour };
      const state = {
        fire,
        handLight,
        absorbed,
        lamps,
        bulbs,
        trains,
        outside: lensOutside,
      };
      const framing = { ...clock, ...state };
      device.queue.writeBuffer(
        wholeUniforms.buffer,
        0,
        uniformsOf({
          ...framing,
          ...full,
          viewProjection,
          eye,
          vignette: drowsy.vignette(),
        }),
      );
      const seen = { viewProjection: shift(viewProjection), eye };
      if (low !== null) {
        device.queue.writeBuffer(
          lowUniforms.buffer,
          0,
          uniformsOf({ ...framing, ...low, ...seen, vignette: 0 }),
        );
      }
      rooms.uploadTrains(trains);
      const sceneGroup = (low === null ? wholeUniforms : lowUniforms).group;
      const repeats = drowsy.repeats();
      const stamps = timer?.stamping() === true ? timer : null;
      const encoder = device.createCommandEncoder();
      const layers = outdoors === null ? null : outside.made().layers;
      if (outdoors !== null) {
        const outdoorsShifted = shift(outdoors.viewProjection);
        layers?.prepare(
          encoder,
          {
            ...outdoors,
            viewProjection: outdoorsShifted,
            inverse: inverse(outdoorsShifted),
            sun: SUN_DIR,
            seconds,
            hour,
            ...drawn,
          },
          low === null ? detail : detail / low.share,
        );
      }
      const beyond =
        through === null || low !== null
          ? null
          : portal.shoot(encoder, through, {
              uniforms: uniformsOf({
                ...framing,
                ...full,
                ...through.seen,
                vignette: 0,
              }),
              clear,
              size: full,
              ...pick(wholeUniforms, 'group'),
            });
      // The outside alone in the low pass, the rooms drawn whole over it.
      const split = low?.drawing === 'outside';
      const shot = { reflection, depth, clear, size: drawn };
      encodeRepeats(repeats, (repeat) => {
        const stamp = stamps?.stamp('scene', true);
        const pass = beginScene(encoder, { ...shot, stamp }, repeat);
        layers?.behind(pass);
        if (!split) rooms.draw(pass, sceneGroup);
        if (through !== null && beyond !== null) {
          portal.lay(pass, beyond, seen.viewProjection, through.opening);
        }
        layers?.over(pass);
        pass.end();
      });
      const mirrored = { walkers: rooms.isWalked(), flood, seconds };
      const lit = encodeRepeats(repeats, (repeat) =>
        reflection.run(
          encoder,
          seen,
          // The rooms the water stands in are drawn later where they are apart.
          split ? { ...mirrored, flood: null } : mirrored,
          stamps?.stamp('mirrors'),
          repeat,
        ),
      );
      const whole = { viewProjection, eye };
      const resolved =
        low === null
          ? lit
          : drowsy.resolve(encoder, lit, whole, stamps?.stamp('resolve'));
      const sharpShot = { reflection: sharp, depth: sharpDepth, size: full };
      const sceneView = split
        ? encodeRepeats(repeats, (repeat) => {
            const pass = beginScene(encoder, { ...sharpShot, clear }, repeat);
            underlay.draw(pass, resolved, whole, full);
            rooms.draw(pass, wholeUniforms.group);
            pass.end();
            return sharp.run(encoder, whole, mirrored, undefined, repeat);
          })
        : resolved;
      const glow = encodeRepeats(repeats, (repeat) =>
        bloom.run(encoder, sceneView, full.width, full.height, repeat),
      );
      const lensGroup = device.createBindGroup({
        layout: layouts.lens,
        entries: [
          { binding: 2, resource: sceneView },
          { binding: 3, resource: glow },
          { binding: 4, resource: sampler },
        ],
      });
      const screen = context.getCurrentTexture().createView();
      encodeRepeats(repeats, (repeat) => {
        cover(
          encoder,
          throughFloor
            ? programOf({ n: lens, dress: lens }).lens
            : outside.made().lens,
          [wholeUniforms.group, lensGroup],
          screen,
          {
            stamp: stamps?.stamp('lens', true),
            scissored: { repeat, ...full },
          },
        );
      });
      stamps?.copy(encoder, low === null ? ['resolve'] : []);
      device.queue.submit([encoder.finish()]);
      stamps?.read();
    },
    drawn: async () => device.queue.onSubmittedWorkDone(),
    ...timedOf(timer),
    dispose: () => {
      timer?.dispose();
      outside.dispose();
      own.dispose();
      depth.dispose();
      sharpDepth.dispose();
      reflection.dispose();
      sharp.dispose();
      underlay.dispose();
      portal.dispose();
      training.dispose();
      drowsy.dispose();
      commit.dispose();
      bloom.dispose();
      wholeUniforms.buffer.destroy();
      lowUniforms.buffer.destroy();
      device.destroy();
    },
  };
}
