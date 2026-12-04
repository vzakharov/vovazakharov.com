'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';

import { pick } from '@/kernel/shared/lib/collections';

import { installConsole } from '@/cube/shared/lib/cube-console';
import { useKeyPress } from '@/cube/shared/lib/key-press';
import { storedSwitch } from '@/cube/shared/lib/stored-switch';
import { isPortal, planted, type Pose } from '@/cube/entities/world';

import { type Charting, sighted } from '../../sight';
import { centredOn, type Size, type View } from '../model/view';
import classes from './atlas.module.scss';
import { floorPlan } from './floor-plan';
import { gestures } from './gestures';
import { paint, type Palette, paletteOf } from './paint';
import { openAtlas } from './store';

/** The key that switches between the corner map and the whole floor. */
const SWITCH = 'KeyM';

/** Whether `cube.map()` last left the map on in this browser. */
const SHOWING = storedSwitch('cube.map', { on: 'on', off: 'off' });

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
  /** The touch screen's button that switches between the corner and the whole floor. */
  toggle: string;
};

type AtlasProps = Charting & {
  copy: AtlasCopy;
  /** Whether to offer a button for the key a touch screen lacks. */
  touch: boolean;
};

/** Whether the map is on, and whether it shows the whole floor or the corner. */
type Shown = { on: boolean; whole: boolean };
const HIDDEN: Shown = { on: false, whole: false };

/** Every press but `on` acts on a map that is on, and on nothing else. */
function shownAfter(
  { on, whole }: Shown,
  press: 'on' | 'off' | 'switch' | 'open' | 'close',
): Shown {
  if (press === 'on') return { on: true, whole };
  if (press === 'off' || !on) return HIDDEN;
  if (press === 'switch') return { on, whole: !whole };
  return { on, whole: press === 'open' };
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
 * The map of the floor the eye is on, off until `cube.map()` in the
 * browser's console turns it on, which the browser remembers: then in a corner, `M` or a press opening the
 * whole floor over the walk and `M` closing it again. It takes in what the
 * eye sees every frame, shown or not.
 */
export function Atlas({ here, copy, touch }: AtlasProps) {
  const [{ on, whole }, act] = useReducer(shownAfter, HIDDEN);
  const [away, setAway] = useState(true);
  const [forgetful, setForgetful] = useState(false);
  const cornerRef = useRef<HTMLCanvasElement>(null);
  const wholeRef = useRef<HTMLCanvasElement>(null);
  /** The whole floor's view, null while it is shut. */
  const viewRef = useRef<View | null>(null);
  /** Whether the whole floor keeps the eye in its middle: until a gesture moves it. */
  const followRef = useRef(true);

  const switched = useCallback(() => {
    act('switch');
  }, []);
  const close = useCallback(() => {
    act('close');
  }, []);
  useKeyPress(SWITCH, switched);

  useEffect(() => {
    // The console is the one thing that turns the map on or off, and the
    // browser keeps which it last was.
    let turned = SHOWING.read() ?? false;
    if (turned) act('on');
    const installed = installConsole({
      /** Turns the map on where it is off and off where on, saying which it now is. */
      map: () => {
        turned = !turned;
        SHOWING.store(turned);
        act(turned ? 'on' : 'off');
        return turned;
      },
    });
    return () => {
      installed.dispose();
    };
  }, []);

  // Out of doors there is no floor to show, so the whole floor shuts.
  useEffect(() => {
    if (away) act('close');
  }, [away]);

  // Each opening of the whole floor starts at the eye.
  useEffect(() => {
    if (whole) return;
    viewRef.current = null;
    followRef.current = true;
  }, [whole]);

  useEffect(() => {
    const store = openAtlas(planted.seed);
    const installed = installConsole(pick(store, 'export', 'import'));
    const palettes = new WeakMap<HTMLCanvasElement, Palette>();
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
        const { pose, opened } = now;
        store.remember(pose.n, sighted(floorPlan, pose, now, opened));
        if (opened !== null && isPortal(opened)) store.discover(opened);
        draw(cornerRef.current, pose, centredOn(pose, pose, CORNER_SIDE));
        const wholeCanvas = wholeRef.current;
        if (wholeCanvas !== null) {
          const side = viewRef.current?.side ?? WHOLE_SIDE;
          if (followRef.current || viewRef.current === null) {
            viewRef.current = centredOn(pose, pose, side);
          }
          draw(wholeCanvas, pose, viewRef.current);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      installed.dispose();
    };
  }, [here]);

  const handlers = useMemo(
    () =>
      gestures(
        () => viewRef.current,
        (next) => {
          viewRef.current = next;
          followRef.current = false;
        },
        () => ({
          width: wholeRef.current?.clientWidth ?? 0,
          height: wholeRef.current?.clientHeight ?? 0,
        }),
      ),
    [],
  );

  const showing = on && !away;
  return (
    <>
      {touch && showing && (
        <button type="button" className={classes['toggle']} onClick={switched}>
          {copy.toggle}
        </button>
      )}
      {showing && !whole && (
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
      {showing && whole && (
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
