import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';
import type { CanDispose } from '@/kernel/shared/typings';

import type { Timed, TimedGpu } from '@/gpu/shared/frame';

import { installConsole } from '@/cube/shared/console';

import type { FrameStage } from '../../../painter';
import { autoQuality } from './auto-quality';
import { DETAIL, type Level, nextLevel, pixelRatio } from './quality-levels';

/** The key that cycles the levels, by physical position. */
export const QUALITY_KEY = 'KeyQ';

/** How long a change shows the level it came to, in milliseconds. */
const ECHO = 2000;

/** A hint line of the quality's: the level it came to. */
export type QualityWay = `quality-${Level}`;

const shareSchema = z.number().positive().max(1);

const echoOf = (level: Level): QualityWay => `quality-${level}`;

export type Hinting = {
  /** `way`, or, for `ECHO` after a change of level, the level it came to. */
  hinted: <W extends string>(way: W | null) => W | QualityWay | null;
};

export type Quality = CanDispose &
  Hinting & {
    /** The GPU's times, for a meter to read beside the quality's own reading. */
    timed: Timed<FrameStage>;
    /**
     * Canvas pixels per CSS pixel for the next frame, as it does or does not
     * draw the outside; `detail` is then that frame's share of the screen's own
     * resolution.
     */
    ratioFor: (outside: boolean) => number;
    detail: () => number;
  };

/**
 * The drawing quality, `high` until `QUALITY_KEY` cycles it, for the walk's
 * life. It holds only for frames that draw the outside; the rest draw at
 * `high`. The console's `cube.setAutoQuality(true)` has every frame, indoors
 * too, drawn at the level `autoQuality` finds by `gpu` instead, until it is
 * turned off or the key takes over; `cube.setGpuShare(0.5)` has that level
 * keep the GPU busy for at most half of each frame.
 */
export function keyedQuality(gpu: TimedGpu<FrameStage>): Quality {
  const auto = autoQuality(gpu);
  let level: Level = 'high';
  let sized: Level = 'high';
  let echo: { level: Level; at: number } | null = null;
  const tell = (changed: Level): void => {
    echo = { level: changed, at: performance.now() };
  };
  const press = ({ code, repeat, ctrlKey, metaKey }: KeyboardEvent) => {
    if (code !== QUALITY_KEY || repeat || ctrlKey || metaKey) return;
    level = nextLevel(auto.isOn() ? sized : level);
    auto.turn(false);
    tell(level);
  };
  globalThis.addEventListener('keydown', press);
  /** How frames are drawn now; `gpuMs` is null where `auto` has read none. */
  const quality = () => ({
    auto: auto.isOn(),
    level: sized,
    gpuMs: auto.gpuMs(),
    gpuShare: auto.share(),
  });
  const installed = installConsole({
    quality,
    setAutoQuality: (on: unknown) => {
      if (typeof on !== 'boolean') {
        throw new TypeError('cube.setAutoQuality takes true or false');
      }
      auto.turn(on);
      return quality();
    },
    setGpuShare: (share: unknown) => {
      const { data, error } = shareSchema.safeParse(share);
      if (error) throw new Error(`cube.setGpuShare: ${z.prettifyError(error)}`);
      auto.setShare(data);
      return quality();
    },
  });
  return {
    ...pick(auto, 'timed'),
    ratioFor: (drawsOutside) => {
      const was = sized;
      if (auto.isOn()) {
        sized = auto.level();
        if (sized !== was) tell(sized);
      } else sized = drawsOutside ? level : 'high';
      return pixelRatio(sized, globalThis.devicePixelRatio);
    },
    detail: () => DETAIL[sized],
    hinted: (way) =>
      echo !== null && performance.now() - echo.at < ECHO
        ? echoOf(echo.level)
        : way,
    dispose: () => {
      installed.dispose();
      globalThis.removeEventListener('keydown', press);
    },
  };
}
