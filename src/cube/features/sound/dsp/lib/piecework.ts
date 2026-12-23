import type { Hushing } from '@/kernel/shared/typings';

import type { Rendering } from '@/cube/shared/lib/rendering';

/** Milliseconds of a frame the rendering may take, and samples a go. */
const BUDGET = 4;
const PIECE = 2048;

/** Sounds being made between frames. */
export type Piecework = Hushing & {
  /** Queues `rendering` behind what is already waiting. */
  add: (rendering: Rendering) => void;
};

/** Renders what it is given a few milliseconds at a time, in order. */
export function piecework(): Piecework {
  const waiting: Rendering[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const work = (): void => {
    const until = performance.now() + BUDGET;
    while (waiting.length > 0 && performance.now() < until) {
      if (waiting[0]?.render(PIECE) ?? true) waiting.shift();
    }
    timer = waiting.length > 0 ? setTimeout(work) : undefined;
  };
  return {
    add: (rendering) => {
      waiting.push(rendering);
      timer ??= setTimeout(work);
    },
    stop: () => {
      clearTimeout(timer);
      waiting.length = 0;
    },
  };
}

/** Whether every sample of `rendering` is made, making none. */
export const isWhole = (rendering: Rendering): boolean => rendering.render(0);

const NONE = new Float32Array(0);

/**
 * What `make` begins, begun only when its turn comes: some take a while to.
 * Until then it has neither samples nor a rate.
 */
export function deferred(make: () => Rendering): Rendering {
  let begun: Rendering | undefined;
  return {
    get rate() {
      return begun?.rate ?? 0;
    },
    get samples() {
      return begun?.samples ?? NONE;
    },
    render: (count) => {
      if (count > 0) begun ??= make();
      return begun?.render(count) ?? false;
    },
  };
}

/** A sound short enough to be made in one go, by `make`, when its turn comes. */
export function atOnce(
  rate: number,
  make: (rate: number) => Float32Array<ArrayBuffer>,
): Rendering {
  let made: Float32Array<ArrayBuffer> | undefined;
  return {
    rate,
    get samples() {
      return made ?? NONE;
    },
    render: (count) => {
      if (count > 0) made ??= make(rate);
      return made !== undefined;
    },
  };
}
