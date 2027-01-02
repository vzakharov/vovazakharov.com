/// <reference types="@webgpu/types" />

import { keptIn } from '@/kernel/shared/cache';
import type { Counted } from '@/kernel/shared/typings';

import { type FaceCounts, packed } from '../../../carriages';
import type { Texturing } from '../../../mesh';
import { type HalfSeen, type TrainSeen, wordOfLook } from '../../../trains';
import type { Drawable, Prepared, Programs } from '../../programs';
import { compileTrains, HALF_FLOATS, type TrainProgram } from './train-program';
import { trainSign } from './train-sign';

/** The trains in the rooms of one place. */
export type TrainsDrawn = Drawable & {
  /** Replaces the trains. */
  upload: (trains: readonly TrainSeen[]) => void;
  /** Draws their panes, after whatever is seen through them. */
  drawPanes: Drawable['draw'];
};

/** Makes places for trains, none in any yet, and readies what draws them: `prepare` rejects with the compiler's words. */
export type Training = Prepared & { open: () => TrainsDrawn };

/** Half a carriage on the GPU, and how many faces of it there are of each kind. */
type HalfBuilt = FaceCounts & { vertices: GPUBuffer };

/** The halves of one train that are built alike: what they are drawn from, whose sign they have, and which of a frame's they are. */
type Run = Counted & {
  built: HalfBuilt;
  sign: GPUBindGroup;
  firstHalf: number;
};

/** The most faces half a carriage has, all of one pattern of corners. */
const FACES_MOST = 8192;
/** How many lines' carriages are kept, each of them as large as a picture. */
const STOCK_KEPT = 8;

const cornersOn = (device: GPUDevice): GPUBuffer => {
  const pattern = [0, 1, 2, 0, 2, 3];
  const corners = Uint16Array.from(
    { length: FACES_MOST * pattern.length },
    (_, nth) =>
      Math.floor(nth / pattern.length) * 4 +
      (pattern[nth % pattern.length] ?? 0),
  );
  const buffer = device.createBuffer({
    size: corners.byteLength,
    usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(buffer, 0, corners);
  return buffer;
};

/** The word of a train's `nth` half: its carriage's, so that its dirt and its lamps are the same in both, below 0 in the one turned round. */
const wordOfHalf = ({ livery }: TrainSeen, nth: number): number =>
  ((livery.looksBy % 0x1_00_00) * 8 + (nth >> 1) + 1) *
  (nth % 2 === 0 ? 1 : -1);

/** `half` of `train` as `train-stage.wgsl` takes it, from its middle on. */
const halfFloats = (
  { coach, livery, doorHalf, station }: TrainSeen,
  { coachAt, toward, ajar, leads, lampsBehind, platform }: HalfSeen,
  word: number,
): number[] =>
  [
    [...coachAt, lampsBehind],
    [...toward, 0, doorHalf],
    [...ajar, leads, livery.worn],
    [...coach.lampGlow, word],
    coach.lampRow,
    [...coach.headlamps.shade, 0],
    [...(station ?? [0, 0, 0]), 0],
    [...(platform ?? [0, 0]), 0, 0],
  ].flat();

/**
 * What puts trains on `device`, seen through groups of the programs' own
 * layouts, their signs each in a store `texturing` makes.
 */
export function trainingOn(
  device: GPUDevice,
  layouts: Programs['layouts'],
  texturing: Texturing,
): Training {
  let program: TrainProgram | null = null;
  let compiling: Promise<void> | null = null;
  let corners: GPUBuffer | null = null;
  const stock = new Map<string, HalfBuilt>();

  const built = ({ coach, livery }: TrainSeen, hasCab: boolean): HalfBuilt =>
    keptIn(stock, `${wordOfLook(livery)}${hasCab ? ' cab' : ''}`, () => {
      const { vertices: faces, solid, panes } = packed(coach.half(hasCab));
      if (Math.max(solid, panes) > FACES_MOST)
        throw new Error('More faces in half a carriage than are drawn');
      const vertices = device.createBuffer({
        size: faces.byteLength,
        usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      });
      device.queue.writeBuffer(vertices, 0, faces);
      return { vertices, solid, panes };
    });

  /** Lets go of the carriages built longest ago, but for those `shown`. */
  const letGo = (shown: ReadonlySet<HalfBuilt>): void => {
    for (const [word, half] of stock) {
      if (stock.size <= STOCK_KEPT * 2) return;
      if (shown.has(half)) continue;
      half.vertices.destroy();
      stock.delete(word);
    }
  };

  const open = (): TrainsDrawn => {
    const signs = texturing();
    let halves: GPUBuffer | null = null;
    let runs: readonly Run[] = [];

    /** Draws each run's faces of one kind, those after the `past` first of it. */
    const drawWith = (
      pass: GPURenderPassEncoder,
      group: GPUBindGroup,
      kind: keyof TrainProgram,
    ): void => {
      if (program === null || corners === null || halves === null) return;
      if (runs.length === 0) return;
      pass.setBindGroup(0, group);
      pass.setPipeline(program[kind]);
      pass.setIndexBuffer(corners, 'uint16');
      pass.setVertexBuffer(1, halves);
      for (const { built: half, sign, firstHalf, count } of runs) {
        pass.setBindGroup(1, sign);
        pass.setVertexBuffer(0, half.vertices);
        const past = kind === 'solid' ? 0 : half.solid * 4;
        pass.drawIndexed(half[kind] * 6, count, 0, past, firstHalf);
      }
    };

    return {
      upload: (trains) => {
        const data: number[] = [];
        runs = trains.flatMap((train) =>
          [false, true].map((hasCab) => {
            const firstHalf = data.length / HALF_FLOATS;
            for (const [nth, half] of train.halves.entries()) {
              if (half.hasCab === hasCab)
                data.push(...halfFloats(train, half, wordOfHalf(train, nth)));
            }
            return {
              built: built(train, hasCab),
              sign: signs.groupOf(trainSign(train.signed)),
              firstHalf,
              count: data.length / HALF_FLOATS - firstHalf,
            };
          }),
        );
        signs.keepOnly(
          new Set(trains.map(({ signed }) => trainSign(signed).id)),
        );
        if (trains.length === 0) return;
        letGo(new Set(runs.map((run) => run.built)));
        const floats = Float32Array.from(data);
        if (halves === null || halves.size < floats.byteLength) {
          halves?.destroy();
          halves = device.createBuffer({
            size: floats.byteLength,
            usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
          });
        }
        device.queue.writeBuffer(halves, 0, floats);
      },
      draw: (pass, group) => {
        drawWith(pass, group, 'solid');
      },
      drawPanes: (pass, group) => {
        drawWith(pass, group, 'panes');
      },
      dispose: () => {
        halves?.destroy();
        halves = null;
        signs.dispose();
      },
    };
  };

  return {
    open,
    prepare: async () => {
      compiling ??= compileTrains(device, layouts).then((made) => {
        program = made;
        corners = cornersOn(device);
      });
      return compiling;
    },
    dispose: () => {
      corners?.destroy();
      for (const { vertices } of stock.values()) vertices.destroy();
      stock.clear();
    },
  };
}
