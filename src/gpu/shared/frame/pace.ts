/** The frames a second a paced loop draws, as near as `strideOf` brings a display to it. */
export const PACED_RATE = 60;

/** Animation frames whose spacing the display's refresh is read from. */
const WINDOW = 15;

/** The share of a refresh a rate may fall short of a whole stride by. */
const SLACK = 0.1;

/**
 * How many refreshes a frame is held for on a display refreshing every
 * `refreshMs`: the most that still draw `rate` frames a second. A whole
 * number, because a frame held for an uneven count of refreshes judders; so a
 * display is drawn at `rate` or faster, and under twice it.
 */
export const strideOf = (refreshMs: number, rate = PACED_RATE): number =>
  Math.max(1, Math.floor(1000 / rate / refreshMs + SLACK));

const medianOf = (values: readonly number[]): number =>
  values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? Infinity;

export type Pace = {
  /**
   * Whether the animation frame at `time` is one to draw; asked at most once
   * for each, in order. A stretch it is not asked about, as a hidden tab
   * leaves, costs it nothing.
   */
  due: (time: number) => boolean;
};

/**
 * Paces a `requestAnimationFrame` loop to `strideOf` the display: a GPU that
 * could draw every refresh of a 120 Hz screen draws every second one, and
 * spends half the power. The refresh is the median spacing of the last
 * animation frames, so a GPU too slow for the display, whose frames come
<<<<<<< HEAD
 * spaced by its own time, draws every one of them. A frame of the same time as
 * the last, as where the cube's rehearsals stop the page's clock, tells nothing
 * of the refresh and is always drawn.
=======
 * spaced by its own time, draws every one of them. Frames of one time, as a
 * coarse or a stopped clock gives, tell nothing of the display.
>>>>>>> origin/main
 */
export function createPace(rate = PACED_RATE): Pace {
  const spacings: number[] = [];
  let previous: number | null = null;
  let held = 0;
  return {
    due: (time) => {
<<<<<<< HEAD
      const isStill = time === previous;
      if (previous !== null && !isStill) {
=======
      if (previous !== null && time > previous) {
>>>>>>> origin/main
        spacings.push(time - previous);
        if (spacings.length > WINDOW) spacings.shift();
      }
      previous = time;
      held += 1;
      if (!isStill && held < strideOf(medianOf(spacings), rate)) return false;
      held = 0;
      return true;
    },
  };
}

/**
 * A `requestAnimationFrame` loop calling `onFrame` for the frames `createPace`
 * lets through, from `start` until `stop`.
 */
export function pacedLoop(onFrame: (time: number) => void) {
  const pace = createPace();
  let frame = 0;
  const tick = (time: number): void => {
    if (pace.due(time)) onFrame(time);
    frame = requestAnimationFrame(tick);
  };
  return {
    start: () => {
      frame = requestAnimationFrame(tick);
    },
    stop: () => {
      cancelAnimationFrame(frame);
    },
  };
}
