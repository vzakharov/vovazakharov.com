import { useCallback, useEffect, useRef } from 'react';

import type { Talking } from '@/cube/shared/backend-protocol';
import {
  lastOf,
  momentOf,
  straight,
  type Talk,
  talkAfter,
  unrolled,
} from '@/cube/features/talk';

/** How many pixels across a head is, which the line is measured in. */
const HEAD_PIXELS = 84;

/** The room for the pen and the loudspeaker between the line and the end of the canvas, in pixels. */
const PEN_ROOM = 52;

/** How much of the line's far end is left for its signs to come apart over, in pixels. */
const FRAYED = 44;

const secondsNow = (): number => performance.now() / 1000;

/** Draws `talk` on `canvas` as it is at `now`. */
function drawn(canvas: HTMLCanvasElement, talk: Talk, now: number): void {
  const context = canvas.getContext('2d');
  if (context === null) return;
  const { clientWidth: wide, clientHeight: tall } = canvas;
  const { devicePixelRatio: dense } = globalThis;
  // Setting a canvas's size clears it too.
  canvas.width = Math.round(wide * dense);
  canvas.height = Math.round(tall * dense);
  if (talk.length === 0) return;
  const line = straight((wide - PEN_ROOM - FRAYED) / HEAD_PIXELS);
  context.scale(dense, dense);
  context.translate(wide - PEN_ROOM, tall / 2);
  context.scale(HEAD_PIXELS, HEAD_PIXELS);
  context.strokeStyle = '#fff';
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const press of talk) {
    const strokes = unrolled(line, press, momentOf(press, now));
    for (const { points, strokeWide, hides } of strokes) {
      const [first, ...rest] = points;
      if (first === undefined) continue;
      context.globalAlpha = hides;
      context.lineWidth = strokeWide;
      context.beginPath();
      context.moveTo(...first);
      // A line to where it already is: a dot.
      for (const point of rest.length === 0 ? [first] : rest) {
        context.lineTo(...point);
      }
      context.stroke();
    }
  }
}

/** The canvas of the player's own line, and what writes on it; it is drawn while anything on it is in sight. */
export function useOwnLine() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const talkRef = useRef<Talk>([]);
  const frameRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      talkRef.current = [];
    },
    [],
  );

  const write = useCallback((said: Talking): void => {
    talkRef.current = talkAfter(talkRef.current, said, secondsNow());
    if (frameRef.current !== null) return;
    const draw = (): void => {
      const now = secondsNow();
      talkRef.current = lastOf(talkRef.current, now);
      const { current: canvas } = canvasRef;
      if (canvas !== null) drawn(canvas, talkRef.current, now);
      frameRef.current =
        talkRef.current.length === 0 ? null : requestAnimationFrame(draw);
    };
    frameRef.current = requestAnimationFrame(draw);
  }, []);

  return { canvasRef, write };
}
