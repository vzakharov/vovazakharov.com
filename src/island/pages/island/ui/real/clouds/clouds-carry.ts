import type { CanDispose, Sized, Timed } from '@/kernel/shared/typings';

import { COVER } from '@/gpu/shared/frame';
import { assemble } from '@/gpu/shared/shader';
import { jitterOf, lowSizeOf, type Share } from '@/gpu/shared/temporal';

import {
  type Eyed,
  type FrameCounts,
  frameFieldAt,
  type FrameView,
  type Sunlit,
} from '@/island/shared/frame';
import type { Elevated } from '@/island/shared/globe';

import { lowBlock } from './clouds-low';
import { CLOUDS_RESOLVE } from './clouds-resolve.shader.generated';
import type { CloudShare } from './clouds-share';

/** The march's target, light and what it lets through. */
export const LIGHT_FORMAT = 'rgba16float';
/** The march's other target, metres to the nearest cloud. */
export const FRONT_FORMAT = 'r32float';

/** What the march draws into: its light and its front. */
export type CloudTargets = {
  readonly light: GPUTextureView;
  readonly front: GPUTextureView;
};

/**
 * Encodes the march into `into`, through the half frame's block, or where
 * `low` is given through that block instead.
 */
export type Marcher = (
  into: CloudTargets,
  low: Float32Array<ArrayBuffer> | null,
) => void;

/** What of a frame says whether the last one's history still holds. */
type Moment = Eyed & Readonly<Timed> & Sunlit & Elevated;

/** Seconds of clock between two frames past which the sky has jumped. */
const LONGEST_STEP = 0.5;
/** The cosine of the angle the sun may turn in a frame and not have jumped. */
const SUN_STEADY = Math.cos(1e-3);
/** What of the eye's height it may move in a frame and not have jumped. */
const EYE_STEP = 0.25;
/** Metres the eye may always move in a frame. */
const EYE_STEP_METRES = 50;

/**
 * Whether `now` is a jump from `then`, which no history carries over: the
 * clock stepped back or far on, the hour set, the eye put somewhere new.
 */
export function jumped(then: Moment, now: Moment): boolean {
  const step = now.seconds - then.seconds;
  if (step < 0 || step > LONGEST_STEP) return true;
  const sun = now.sun.reduce((sum, v, k) => sum + v * (then.sun[k] ?? 0), 0);
  if (sun < SUN_STEADY) return true;
  const moved = Math.hypot(...now.eye.map((v, k) => v - (then.eye[k] ?? 0)));
  return moved > Math.max(EYE_STEP * now.height, EYE_STEP_METRES);
}

/** Floats of `clouds-resolve.wgsl`'s `CloudsCarry`: a matrix, two vectors. */
const CARRY_FLOATS = 16 + 4 + 4;
const VIEW_PROJECTION = frameFieldAt('viewProjection');

/** A pair of targets at one size, and what disposes them. */
type Pair = Sized & CanDispose & CloudTargets;

/** The clouds' half frame kept two deep, one read while the other is written. */
type History = Sized &
  CanDispose & {
    readonly slots: readonly [CloudTargets, CloudTargets];
    readonly shows: readonly [GPUBindGroup, GPUBindGroup];
  };

/** The last frame the history holds, as the next one reprojects from it. */
type Last = Moment & { readonly viewProjection: Float32Array };

/**
 * The clouds' half frame carried over frames: marched whole on a reset or at
 * share 1, else one pixel of each share×share block a frame, the rest carried
 * from the frame before.
 */
export type CloudsCarry = CanDispose & {
  /**
   * Encodes the frame `view`, of a `size` half frame whose packed block is
   * `half`, at `share`, the march drawn by `march`.
   */
  frame: (
    encoder: GPUCommandEncoder,
    view: FrameView,
    frame: { half: Float32Array; size: Sized; share: CloudShare },
    march: Marcher,
  ) => void;
  /** The show's group over the newest half frame; none before the first. */
  shown: () => GPUBindGroup | null;
};

type Carrying = {
  readonly device: GPUDevice;
  readonly counts: FrameCounts;
  /** The group 0 the resolve reads the half frame's block by. */
  readonly halfGroup: GPUBindGroup;
  readonly frameLayout: GPUBindGroupLayout;
  /** The show's group over a half frame's targets. */
  readonly showOf: (targets: CloudTargets) => GPUBindGroup;
};

export function cloudsCarry({
  device,
  counts,
  halfGroup,
  frameLayout,
  showOf,
}: Carrying): CloudsCarry {
  const fragment = GPUShaderStage.FRAGMENT;
  const carryLayout = device.createBindGroupLayout({
    label: 'clouds carry',
    entries: [
      { binding: 0, visibility: fragment, buffer: { type: 'uniform' } },
      ...[1, 2, 3, 4].map((binding) => ({
        binding,
        visibility: fragment,
        texture: {
          sampleType:
            binding % 2 === 0
              ? ('unfilterable-float' as const)
              : ('float' as const),
        },
      })),
      { binding: 5, visibility: fragment, sampler: {} },
    ],
  });
  const shaderModule = device.createShaderModule({
    label: 'clouds carry',
    code: assemble([COVER, CLOUDS_RESOLVE]),
  });
  const pipeline = device.createRenderPipeline({
    label: 'clouds carry',
    layout: device.createPipelineLayout({
      bindGroupLayouts: [frameLayout, carryLayout],
    }),
    vertex: { module: shaderModule, entryPoint: 'coverVertex' },
    fragment: {
      module: shaderModule,
      entryPoint: 'cloudsResolveFragment',
      targets: [{ format: LIGHT_FORMAT }, { format: FRONT_FORMAT }],
    },
  });
  const uniforms = device.createBuffer({
    label: 'clouds carry',
    size: CARRY_FLOATS * 4,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const filter = device.createSampler({
    magFilter: 'linear',
    minFilter: 'linear',
  });

  const pair = ({ width, height }: Sized, label: string): Pair => {
    const target = (part: string, format: GPUTextureFormat) =>
      device.createTexture({
        label: `${label} ${part}`,
        size: [width, height],
        format,
        usage:
          GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      });
    const light = target('light', LIGHT_FORMAT);
    const front = target('front', FRONT_FORMAT);
    return {
      width,
      height,
      light: light.createView(),
      front: front.createView(),
      dispose: () => {
        light.destroy();
        front.destroy();
      },
    };
  };

  let history: History | null = null;
  /** Which of the history's slots holds the newest frame. */
  let newest: 0 | 1 = 0;
  /** The frame the newest slot holds; null where it holds none. */
  let last: Last | null = null;
  let low: (Pair & { readonly share: Share }) | null = null;
  /** The resolve's groups over `low`, each reading one of the history's slots. */
  let carrying: readonly [GPUBindGroup, GPUBindGroup] | null = null;
  /** Frames drawn low since the last whole one: which phase is next. */
  let phases = 0;

  const historyFor = (size: Sized): History => {
    if (history?.width === size.width && history.height === size.height) {
      return history;
    }
    history?.dispose();
    last = null;
    carrying = null;
    const slots = [pair(size, 'clouds 0'), pair(size, 'clouds 1')] as const;
    history = {
      ...size,
      slots,
      shows: [showOf(slots[0]), showOf(slots[1])],
      dispose: () => {
        for (const slot of slots) slot.dispose();
      },
    };
    return history;
  };

  const lowFor = (size: Sized, share: Share, held: History) => {
    const { width, height } = lowSizeOf(size, share);
    const made =
      low?.width === width && low.height === height && low.share === share
        ? low
        : { ...pair({ width, height }, 'clouds low'), share };
    if (made !== low) {
      low?.dispose();
      low = made;
      carrying = null;
    }
    const group = (slot: CloudTargets) =>
      device.createBindGroup({
        label: 'clouds carry',
        layout: carryLayout,
        entries: [
          { binding: 0, resource: { buffer: uniforms } },
          { binding: 1, resource: made.light },
          { binding: 2, resource: made.front },
          { binding: 3, resource: slot.light },
          { binding: 4, resource: slot.front },
          { binding: 5, resource: filter },
        ],
      });
    carrying ??= [group(held.slots[0]), group(held.slots[1])];
    return { targets: made, groups: carrying };
  };

  return {
    frame: (encoder, view, { half, size, share }, march) => {
      const held = historyFor(size);
      const next = newest === 0 ? 1 : 0;
      const into = held.slots[next];
      const from = last !== null && !jumped(last, view) ? last : null;
      if (share === 1 || from === null) {
        phases = 0;
        march(into, null);
      } else {
        const phase = jitterOf(share, phases);
        phases += 1;
        const { targets, groups } = lowFor(size, share, held);
        march(targets, lowBlock(half, phase, size, share));
        const data = new Float32Array(CARRY_FLOATS);
        data.set(from.viewProjection, 0);
        data.set([...view.eye.map((v, k) => v - (from.eye[k] ?? 0)), 0], 16);
        data.set([...phase, share, 0], 20);
        device.queue.writeBuffer(uniforms, 0, data);
        counts.uploads += 1;
        counts.uploadBytes += data.byteLength;
        const pass = encoder.beginRenderPass({
          label: 'clouds carry',
          colorAttachments: [
            { view: into.light, loadOp: 'clear', storeOp: 'store' },
            { view: into.front, loadOp: 'clear', storeOp: 'store' },
          ],
        });
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, halfGroup);
        pass.setBindGroup(1, groups[newest]);
        pass.draw(3);
        pass.end();
        counts.draws += 1;
      }
      newest = next;
      const { eye, seconds, sun, height } = view;
      last = {
        eye,
        seconds,
        sun,
        height,
        viewProjection: half.slice(VIEW_PROJECTION, VIEW_PROJECTION + 16),
      };
    },
    shown: () => history?.shows[newest] ?? null,
    dispose: () => {
      history?.dispose();
      low?.dispose();
      uniforms.destroy();
    },
  };
}
