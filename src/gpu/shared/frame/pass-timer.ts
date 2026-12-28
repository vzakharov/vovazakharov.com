/// <reference types="@webgpu/types" />

import { asError } from '@/kernel/shared/lib/error-class';
import type { CanDispose } from '@/kernel/shared/typings';

/**
 * The stretches of a frame the GPU times, in the order a frame runs them.
 * Stage `i` runs from instant `i` to instant `i + 1`: instant 0 is the first
 * stage's start, and each later one the end of the stage before it, stamped
 * by the pass that ends it or, for a stage no pass of its own ends, by the
 * start of the pass that opens the next.
 */
export type Stages<S extends string> = readonly [S, ...S[]];

/** Milliseconds of GPU time per frame on each stage, the mean of a window. */
export type PassTimes<S extends string> = ReadonlyMap<S, number>;

type TimingSwitch = {
  /**
   * Starts or stops timing, dropping whatever was timed before: while off, a
   * frame carries no stamps and reads nothing back.
   */
  timing: (on: boolean) => void;
};

export type Timed<S extends string> = TimingSwitch & {
  /**
   * The GPU's time per frame on each stage, the mean of the frames read
   * since the last call; null where the GPU cannot time passes, or no frame
   * was read.
   */
  passTimes: () => PassTimes<S> | null;
};

export type TimedGpu<S extends string> = Timed<S> & {
  /** Whether the GPU can time passes; true while there is none yet to ask. */
  canTime: () => boolean;
};

export type PassTimer<S extends string> = CanDispose &
  TimingSwitch & {
    /** Whether frames are stamped: off until `timing` turns it on. */
    stamping: () => boolean;
    /**
     * The stamps of a pass that ends `stage`; with `opens`, also of its
     * start, which is the end of the stage before.
     */
    stamp: (stage: S, opens?: boolean) => GPURenderPassTimestampWrites;
    /**
     * Records copying this frame's stamps out, unless a read is under way;
     * `skipped` are the stages this frame ran no pass of, whose end it left
     * unwritten.
     */
    copy: (encoder: GPUCommandEncoder, skipped: readonly S[]) => void;
    /** Reads back the stamps `copy` copied, once the frame is submitted. */
    read: () => void;
    /** The mean of the frames read since the last call, or null if none was. */
    take: () => PassTimes<S> | null;
  };

const NANOS_PER_MS = 1e6;

const zeroes = <S extends string>(stages: Stages<S>): Map<S, number> =>
  new Map(stages.map((stage) => [stage, 0]));

const timeOf = <S extends string>(times: PassTimes<S>, stage: S): number =>
  times.get(stage) ?? 0;

/**
 * Each stage's span, in ms, from one frame's stamps in nanoseconds. A stage
 * `skipped` spent no time, and the next starts from the last stamp written.
 */
export function spansOf<S extends string>(
  stages: Stages<S>,
  stamps: BigInt64Array,
  skipped: readonly S[],
): PassTimes<S> {
  const at = (index: number): number => Number(stamps[index] ?? 0n);
  const spans = zeroes(stages);
  let from = at(0);
  for (const [index, stage] of stages.entries()) {
    if (skipped.includes(stage)) continue;
    const to = at(index + 1);
    spans.set(stage, Math.max(to - from, 0) / NANOS_PER_MS);
    from = to;
  }
  return spans;
}

/** `times` as one line of a frame-rate meter. */
export const timesLine = <S extends string>(
  stages: Stages<S>,
  times: PassTimes<S>,
): string =>
  `GPU ms: ${stages.map((stage) => `${stage} ${timeOf(times, stage).toFixed(2)}`).join(' · ')}`;

/** `timer` as a meter reads it, or nothing to read where there is none. */
export const timedOf = <S extends string>(
  timer: PassTimer<S> | null,
): TimedGpu<S> => ({
  canTime: () => timer !== null,
  passTimes: () => timer?.take() ?? null,
  timing: (on) => {
    timer?.timing(on);
  },
});

/**
 * `Timed` over a drawing that may not be made yet: the switch is held, and
 * handed on to the drawing `settle` is given once it is.
 */
export function heldTiming<S extends string>(
  drawing: () => TimedGpu<S> | null,
): {
  timed: TimedGpu<S>;
  settle: (made: Timed<S>) => void;
} {
  let on = false;
  return {
    timed: {
      canTime: () => drawing()?.canTime() ?? true,
      passTimes: () => drawing()?.passTimes() ?? null,
      timing: (next) => {
        on = next;
        drawing()?.timing(next);
      },
    },
    settle: (made) => {
      made.timing(on);
    },
  };
}

/**
 * A timer of `stages` over `device`, which must have been made with
 * `timestamp-query`. `onError` hears a read that fails while the timer is
 * live.
 */
export function createPassTimer<S extends string>(
  device: GPUDevice,
  stages: Stages<S>,
  onError: (error: Error) => void,
): PassTimer<S> {
  const count = stages.length + 1;
  const querySet = device.createQuerySet({ type: 'timestamp', count });
  const bytes = count * BigInt64Array.BYTES_PER_ELEMENT;
  const resolved = device.createBuffer({
    size: bytes,
    usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC,
  });
  const readback = device.createBuffer({
    size: bytes,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  });
  /** Whether `readback` is copied into or mapped, and so off limits. */
  let busy = false;
  /** Whether this frame's encoder copies into `readback`. */
  let copied = false;
  /** The stages the frame `readback` holds ran no pass of. */
  let skippedThen: readonly S[] = [];
  let disposed = false;
  let stamping = false;
  let sum = zeroes(stages);
  let frames = 0;

  const read = async (): Promise<void> => {
    await readback.mapAsync(GPUMapMode.READ);
    const stamps = BigInt64Array.from(
      new BigInt64Array(readback.getMappedRange()),
    );
    readback.unmap();
    const spans = spansOf(stages, stamps, skippedThen);
    for (const stage of stages) {
      sum.set(stage, timeOf(sum, stage) + timeOf(spans, stage));
    }
    frames += 1;
    busy = false;
  };

  return {
    stamping: () => stamping,
    timing: (on) => {
      stamping = on;
      sum = zeroes(stages);
      frames = 0;
    },
    stamp: (stage, opens = false) => {
      const index = stages.indexOf(stage);
      return {
        querySet,
        ...(opens ? { beginningOfPassWriteIndex: index } : {}),
        endOfPassWriteIndex: index + 1,
      };
    },
    copy: (encoder, skipped) => {
      copied = !busy;
      if (!copied) return;
      busy = true;
      skippedThen = skipped;
      encoder.resolveQuerySet(querySet, 0, count, resolved, 0);
      encoder.copyBufferToBuffer(resolved, 0, readback, 0, bytes);
    },
    read: () => {
      if (!copied) return;
      copied = false;
      read().catch((error: unknown) => {
        // Destroying the buffers rejects a read under way; that one is moot.
        if (disposed) return;
        onError(asError(error));
      });
    },
    take: () => {
      if (frames === 0) return null;
      const mean = zeroes(stages);
      for (const stage of stages) mean.set(stage, timeOf(sum, stage) / frames);
      sum = zeroes(stages);
      frames = 0;
      return mean;
    },
    dispose: () => {
      disposed = true;
      querySet.destroy();
      resolved.destroy();
      readback.destroy();
    },
  };
}
