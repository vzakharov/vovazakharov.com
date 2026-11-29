'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';

import { useKeyPress } from '@/cube/shared/lib/key-press';
import { planted, type Pose, type Room } from '@/cube/entities/world';

import type { Charting } from '../model/here';
import { centredOn, type Size, type View } from '../model/view';
import classes from './atlas.module.scss';
import { gestures } from './gestures';
import { paint, type Palette, paletteOf } from './paint';
import { openAtlas } from './store';

/** The key that shows and hides the map, and closes the whole floor. */
const TOGGLE = 'KeyM';
const CLOSE = 'Escape';

/** The pixels a room's side takes in the corner, and on opening the whole floor. */
const CORNER_SIDE = 18;
const WHOLE_SIDE = 28;

export type AtlasCopy = {
  /** The corner map's name, which a press opens the whole floor from. */
  corner: string;
  whole: string;
  close: string;
  /** Shown where the browser keeps no map past the page. */
  forgetful: string;
  /** The touch screen's button that shows and hides the map. */
  toggle: string;
};

type AtlasProps = Charting & {
  copy: AtlasCopy;
  /** Whether to offer a button for the key a touch screen lacks. */
  touch: boolean;
  /** Hears the whole floor open and close, which holds the body still. */
  onOpen: (open: boolean) => void;
};

/** Whether the corner map is up, and whether the whole floor is open over it. */
type Shown = { shown: boolean; open: boolean };
const HIDDEN: Shown = { shown: false, open: false };

/** `M` closes the whole floor where it is open, and toggles the corner where not. */
function shownAfter(
  { shown, open }: Shown,
  press: 'toggle' | 'open' | 'close',
): Shown {
  if (press === 'open') return { shown, open: true };
  if (press === 'close' || open) return { shown, open: false };
  return { shown: !shown, open: false };
}

/** `canvas` sized to its box at the screen's density, and its size in CSS pixels. */
function fitted(canvas: HTMLCanvasElement): Size {
  const ratio = globalThis.devicePixelRatio;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const across = Math.max(1, Math.round(width * ratio));
  const down = Math.max(1, Math.round(height * ratio));
  // Assigning a canvas's size clears it, so only a change is assigned.
  if (canvas.width !== across) canvas.width = across;
  if (canvas.height !== down) canvas.height = down;
  canvas.getContext('2d')?.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { width, height };
}

/**
 * The map of the floor the eye is on, in a corner once `M` is pressed and
 * gone on the next, the whole floor opening from it on a press. It remembers
 * the rooms the scene has built its view from all along, shown or not.
 */
export function Atlas({ here, copy, touch, onOpen }: AtlasProps) {
  const [{ shown, open }, act] = useReducer(shownAfter, HIDDEN);
  const [away, setAway] = useState(true);
  const [forgetful, setForgetful] = useState(false);
  const cornerRef = useRef<HTMLCanvasElement>(null);
  const wholeRef = useRef<HTMLCanvasElement>(null);
  /** The whole floor's view, set on opening it and moved by the gestures. */
  const viewRef = useRef<View | null>(null);

  const toggle = useCallback(() => {
    act('toggle');
  }, []);
  const close = useCallback(() => {
    act('close');
  }, []);
  useKeyPress(TOGGLE, toggle);
  useKeyPress(CLOSE, close);

  // Out of doors there is no floor to show, so the whole floor shuts.
  useEffect(() => {
    if (away) act('close');
  }, [away]);

  useEffect(() => {
    onOpen(open);
    if (!open) viewRef.current = null;
  }, [open, onOpen]);

  useEffect(() => {
    const store = openAtlas(planted.seed);
    const palettes = new WeakMap<HTMLCanvasElement, Palette>();
    let seen: readonly Room[] | null = null;
    const draw = (canvas: HTMLCanvasElement | null, pose: Pose, view: View) => {
      const context = canvas?.getContext('2d');
      if (canvas === null || context === undefined || context === null) return;
      const palette = palettes.get(canvas) ?? paletteOf(canvas);
      palettes.set(canvas, palette);
      const size = fitted(canvas);
      paint(context, size, view, pose.n, store.floor(pose.n), pose, palette);
    };
    let frame = 0;
    const tick = () => {
      const now = here();
      setAway(now === null);
      setForgetful(!store.remembers());
      if (now !== null) {
        if (now.seen !== seen) store.remember(now.seen);
        seen = now.seen;
        const { pose } = now;
        draw(cornerRef.current, pose, centredOn(pose, pose, CORNER_SIDE));
        viewRef.current ??= centredOn(pose, pose, WHOLE_SIDE);
        draw(wholeRef.current, pose, viewRef.current);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [here]);

  const handlers = useMemo(
    () =>
      gestures(
        () => viewRef.current,
        (next) => {
          viewRef.current = next;
        },
        () => ({
          width: wholeRef.current?.clientWidth ?? 0,
          height: wholeRef.current?.clientHeight ?? 0,
        }),
      ),
    [],
  );

  return (
    <>
      {touch && !away && (
        <button type="button" className={classes['toggle']} onClick={toggle}>
          {copy.toggle}
        </button>
      )}
      {shown && !away && !open && (
        <div className={classes['corner']}>
          <canvas
            ref={cornerRef}
            className={classes['canvas']}
            aria-label={copy.whole}
          />
          <button
            type="button"
            className={classes['press']}
            onClick={() => {
              act('open');
            }}
          >
            <span className={classes['unseen']}>{copy.corner}</span>
          </button>
          {forgetful && <p className={classes['note']}>{copy.forgetful}</p>}
        </div>
      )}
      {open && !away && (
        <dialog open className={classes['whole']} aria-label={copy.whole}>
          <canvas ref={wholeRef} className={classes['canvas']} {...handlers} />
          <button type="button" className={classes['close']} onClick={close}>
            {copy.close}
          </button>
          {forgetful && <p className={classes['note']}>{copy.forgetful}</p>}
        </dialog>
      )}
    </>
  );
}
