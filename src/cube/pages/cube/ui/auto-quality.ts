import {
  PACED_RATE,
  type PassTimes,
  type Timed,
  type TimedGpu,
} from '@/gpu/shared/frame';

import type { FrameStage } from './frame-stages';
import { DETAIL, type Level, QUALITIES } from './quality-levels';

/**
 * The most of the time a frame lasts at the paced rate that the GPU is to be
 * busy for: under all of it, since a GPU that only just keeps the rate never
 * rests, and runs as hot as one that cannot. A judgement, not a measurement,
 * so the console can set another.
 */
const SHARE = 0.7;

/** The milliseconds of a frame that `share` of it is. */
const budgetOf = (share: number): number => (share * 1000) / PACED_RATE;

/** The share of the budget a sharper level is to be sure of fitting in. */
const SURE = 0.85;

/** Readings in a row that must find room for a sharper level before it is taken. */
const PATIENCE = 3;

/** Milliseconds of frames a reading is the mean of. */
const WINDOW = 500;

/**
 * The level a frame costing the GPU `gpuMs` at `level` asks for to stay within
 * `budget` milliseconds, one step at most away. A sharper one is judged as if
 * the whole cost grew with its pixels, which is the most it can: so a level just
 * left for its cost is not asked for again by the same view.
 */
export function levelFor(level: Level, gpuMs: number, budget: number): Level {
  const at = QUALITIES.indexOf(level);
  if (gpuMs > budget) return QUALITIES[at + 1] ?? level;
  const sharper = QUALITIES[at - 1];
  if (sharper === undefined) return level;
  const grown = gpuMs * (DETAIL[sharper] / DETAIL[level]) ** 2;
  return grown < SURE * budget ? sharper : level;
}

/**
 * The level that follows a run of readings, `high` at first: down as soon as
 * one is over the budget, up only after `PATIENCE` of them have room.
 */
export function createSteps() {
  let level: Level = 'high';
  let roomy = 0;
  /** Whether the next reading has frames of the level before in it. */
  let isMixed = false;
  return {
    level: () => level,
    /** Hears the mean GPU time of the frames since the last reading. */
    read: (gpuMs: number, budget: number): void => {
      if (isMixed) {
        isMixed = false;
        return;
      }
      const asked = levelFor(level, gpuMs, budget);
      const isSharper = DETAIL[asked] > DETAIL[level];
      roomy = isSharper ? roomy + 1 : 0;
      if (asked === level || (isSharper && roomy < PATIENCE)) return;
      level = asked;
      roomy = 0;
      isMixed = true;
    },
  };
}

/** Whether the level follows the GPU, from one walk to the next for the page's life. */
let isOn = false;

/** The share of a frame the level keeps the GPU within, over 0 and up to 1, for as long. */
let share = SHARE;

const totalOf = (times: PassTimes<FrameStage>): number =>
  [...times.values()].reduce((sum, ms) => sum + ms, 0);

/**
 * The level that keeps the GPU's time per frame within `share` of it, while
 * turned on. A reading of `gpu` is gone once taken, and this takes them all
 * then, so a meter reads by `timed`. What a frame draws before its first stage
 * goes untimed: the sky's clouds, and the rooms past a portal.
 */
export function autoQuality(gpu: TimedGpu<FrameStage>) {
  let steps = createSteps();
  let times: PassTimes<FrameStage> | null = null;
  let since = performance.now();
  let isMetered = false;
  const time = (): void => {
    gpu.timing(isMetered || isOn);
  };
  time();

  const timed: Timed<FrameStage> = {
    passTimes: () => (isOn ? times : gpu.passTimes()),
    timing: (on) => {
      isMetered = on;
      time();
    },
  };
  return {
    timed,
    isOn: () => isOn,
    /** Throws where it is to be on and there are no times to go by. */
    turn: (on: boolean): void => {
      if (on && !gpu.canTime()) {
        throw new Error('This browser does not tell how long the GPU takes');
      }
      isOn = on;
      steps = createSteps();
      times = null;
      since = performance.now();
      time();
    },
    share: () => share,
    setShare: (to: number): void => {
      share = to;
    },
    /** The mean GPU time of the last frames read, null before any was. */
    gpuMs: () => (times === null ? null : totalOf(times)),
    /** The next frame's level; asked of every frame. */
    level: (): Level => {
      const now = performance.now();
      if (now - since < WINDOW) return steps.level();
      since = now;
      const read = gpu.passTimes();
      if (read !== null) {
        times = read;
        steps.read(totalOf(read), budgetOf(share));
      }
      return steps.level();
    },
  };
}
