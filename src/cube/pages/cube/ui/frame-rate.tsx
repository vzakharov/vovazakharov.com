'use client';

import { useCallback, useEffect, useState } from 'react';

import { type PassTimes, type Timed, timesLine } from '@/gpu/shared/frame';

import { useKeyPress } from '@/cube/shared/lib/key-press';

import classes from './cube.module.scss';
import type { Counted } from './cube-scene-contract';
import { FRAME_STAGES, type FrameStage } from './frame-stages';

/** The key that shows and hides the meter, by physical position. */
const TOGGLE = 'KeyF';

/** How long the meter averages over before it shows a new reading, in ms. */
const WINDOW = 500;

/** Frames a second, the mean milliseconds between them, and the GPU's stages. */
type Reading = {
  fps: number;
  interval: number;
  gpu: PassTimes<FrameStage> | null;
};

/** One reading as the meter shows it, a line for the GPU's stages under it. */
const readingLines = ({ fps, interval, gpu }: Reading): string => {
  const frame = `${fps.toFixed(0)} fps · ${interval.toFixed(1)} ms`;
  return gpu === null ? frame : `${frame}\n${timesLine(FRAME_STAGES, gpu)}`;
};

/**
 * The frames the cube draws each second, the mean time between them and,
 * where the GPU can time its passes, how long each stage of a frame takes
 * there, shown in a corner once `F` is pressed and gone on the next press. It
 * reads `frames` once a window, and runs, the GPU's timer with it, only while
 * shown.
 */
export function FrameRate({
  passTimes,
  timing,
  frames,
}: Timed<FrameStage> & Counted) {
  const [shown, setShown] = useState(false);
  const [reading, setReading] = useState<Reading | null>(null);

  const toggle = useCallback(() => {
    setShown((was) => !was);
    setReading(null);
  }, []);
  useKeyPress(TOGGLE, toggle);

  useEffect(() => {
    if (!shown) return;
    let frame = 0;
    let since = performance.now();
    let counted = frames();
    timing(true);
    const tick = (time: number) => {
      const spent = time - since;
      if (spent >= WINDOW) {
        // A walk begun anew counts from none; a paused one draws none.
        const drawn = Math.max(0, frames() - counted);
        setReading({
          fps: (drawn * 1000) / spent,
          interval: spent / Math.max(1, drawn),
          gpu: passTimes(),
        });
        since = time;
        counted = frames();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      timing(false);
    };
  }, [shown, passTimes, timing, frames]);

  if (!shown) return null;
  return (
    <p className={classes['frameRate']}>
      {reading === null ? '…' : readingLines(reading)}
    </p>
  );
}
