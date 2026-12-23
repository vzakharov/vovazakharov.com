'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { pick } from '@/kernel/shared/lib/collections';
import type { Sized } from '@/kernel/shared/typings';

import { installConsole } from '@/cube/shared/console';
import { useKeyPress } from '@/cube/shared/lib/key-press';
import { storedSwitch } from '@/cube/shared/lib/stored-switch';
import {
  farSideOf,
  isPortal,
  planted,
  type WithLots,
} from '@/cube/entities/world';

import { type Charting, type Players, sighted } from '../../sight';
import { boughtFrom } from '../model/bought';
import {
  type Steer,
  type Steered,
  steered,
  STEERS,
  zoomedSide,
} from '../model/steer';
import { centredOn, mapEnabled, type MapView, sideWithin } from '../model/view';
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

/** The whole floor's controls' keys, by physical position, and what each types. */
const STEER_KEYS: Record<Steer, { code: string; key: string }> = {
  whole: { code: 'Semicolon', key: ';' },
  out: { code: 'Comma', key: ',' },
  in: { code: 'Period', key: '.' },
  centre: { code: 'Slash', key: '/' },
};

export type AtlasCopy = {
  /** The corner map's name, which a press opens the whole floor from. */
  corner: string;
  whole: string;
  close: string;
  /** Shown where the browser keeps no map past the page. */
  forgetful: string;
  /** The touch screen's button that switches between the corner and the whole floor. */
  toggle: string;
  steer: Record<Steer, string>;
};

type AtlasProps = Charting &
  WithLots & {
    copy: AtlasCopy;
    /** Whether to offer a button for the key a touch screen lacks. */
    touch: boolean;
  };

/** `canvas`'s box in CSS pixels, none while it is not drawn. */
const sizeOf = (canvas: HTMLCanvasElement | null): Sized => ({
  width: canvas?.clientWidth ?? 0,
  height: canvas?.clientHeight ?? 0,
});

/** `canvas` sized to its box at the screen's density, and its size in CSS pixels. */
function fitted(canvas: HTMLCanvasElement): Sized {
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
 * The corner map opens from floor 5. M or a press opens the whole floor.
 * The map records what the eye sees every frame, even when hidden.
 */
export function Atlas({ here, lots, copy, touch }: AtlasProps) {
  const [showing, setShowing] = useState(false);
  const [whole, setWhole] = useState(false);
  const [forgetful, setForgetful] = useState(false);
  /** The view's `followsEye`, as state, so `centre` shows it pressed. */
  const [following, setFollowing] = useState(true);
  const cornerRef = useRef<HTMLCanvasElement>(null);
  const wholeRef = useRef<HTMLCanvasElement>(null);
  /** The whole floor's view, null while it is shut. */
  const steeredRef = useRef<Steered | null>(null);
  /** What the whole floor's controls asked since the last frame, in order. */
  const steerRef = useRef<Steer[]>([]);

  const switched = useCallback(() => {
    if (showing) setWhole((open) => !open);
  }, [showing]);
  const close = useCallback(() => {
    setWhole(false);
  }, []);
  useKeyPress(SWITCH, switched);
  const steers = useMemo((): Record<Steer, () => void> => {
    const to = (how: Steer) => () => {
      steerRef.current.push(how);
    };
    return {
      whole: to('whole'),
      out: to('out'),
      in: to('in'),
      centre: to('centre'),
    };
  }, []);
  useKeyPress(STEER_KEYS.whole.code, steers.whole);
  useKeyPress(STEER_KEYS.out.code, steers.out);
  useKeyPress(STEER_KEYS.in.code, steers.in);
  useKeyPress(STEER_KEYS.centre.code, steers.centre);

  // Each opening of the whole floor starts at the eye.
  useEffect(() => {
    if (whole) return;
    steeredRef.current = null;
  }, [whole]);

  useEffect(() => {
    const store = openAtlas(planted.seed);
    let choice = SHOWING.read();
    let floor = 0;
    const installed = installConsole({
      ...pick(store, 'export', 'import'),
      map: () => {
        choice = !mapEnabled(floor, choice);
        SHOWING.store(choice);
        return choice;
      },
    });
    const boughtOn = boughtFrom(lots);
    const palettes = new WeakMap<HTMLCanvasElement, Palette>();
    const draw = (
      canvas: HTMLCanvasElement | null,
      players: Players,
      view: MapView,
    ) => {
      const context = canvas?.getContext('2d');
      if (canvas === null || context === undefined || context === null) return;
      const palette = palettes.get(canvas) ?? paletteOf(canvas);
      palettes.set(canvas, palette);
      const size = fitted(canvas);
      const known = store.floor(view.n);
      paint(context, size, view, known, boughtOn(view.n), players, palette);
    };
    let frame = 0;
    /** The corner's room side, which its zoom keys change for the page's life. */
    let cornerSide = CORNER_SIDE;
    const tick = () => {
      const now = here();
      floor = now?.pose.n ?? 0;
      const visible = now !== null && mapEnabled(floor, choice);
      setShowing(visible);
      if (!visible) setWhole(false);
      setForgetful(!store.remembers());
      const asked = steerRef.current.splice(0);
      const wholeCanvas = wholeRef.current;
      if (now !== null) {
        const { pose, opened, epochMs, walkers } = now;
        // An open portal's doorway shows another floor; a shut one's, the room behind.
        const behind =
          opened !== null && farSideOf(opened, epochMs) === null
            ? opened
            : null;
        const { sees, ...charted } = sighted(floorPlan, pose, now, behind);
        store.remember(pose.n, charted);
        store.walk(pose);
        if (opened !== null) store.open(opened);
        if (opened !== null && isPortal(opened)) store.discover(opened);
        const corner = cornerRef.current;
        const size = sizeOf(corner);
        // The corner zooms by the keys the whole floor would take, while it is shut.
        for (const how of wholeCanvas === null ? asked : []) {
          if (how === 'in' || how === 'out') {
            cornerSide = zoomedSide(cornerSide, how, pose.n, size);
          }
        }
        const side = sideWithin(cornerSide, pose.n, size);
        const players = { pose, sees, walkers };
        draw(corner, players, centredOn(pose, pose, side));
        if (wholeCanvas !== null) {
          const wholeSize = sizeOf(wholeCanvas);
          const step = (was: Steered | null, how: Steer | null) =>
            steered(was, how, pose, wholeSize, WHOLE_SIDE);
          let shown = step(steeredRef.current, null);
          for (const how of asked) shown = step(shown, how);
          steeredRef.current = shown;
          setFollowing(shown.followsEye);
          draw(wholeCanvas, players, shown.view);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      installed.dispose();
    };
  }, [here, lots]);

  const handlers = useMemo(
    () =>
      gestures(
        () => steeredRef.current?.view ?? null,
        (next) => {
          steeredRef.current = { view: next, followsEye: false, back: null };
        },
        () => sizeOf(wholeRef.current),
      ),
    [],
  );

  // The whole floor's canvas mounts with it, and takes the wheel and pinch while it lives.
  useEffect(() => {
    const canvas = wholeRef.current;
    if (!showing || !whole || canvas === null) return;
    return handlers.bind(canvas);
  }, [handlers, showing, whole]);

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
              setWhole(true);
            }}
          >
            <span className={classes['unseen']}>{copy.corner}</span>
          </button>
          {forgetful && <p className={classes['note']}>{copy.forgetful}</p>}
        </div>
      )}
      {showing && whole && (
        <dialog open className={classes['whole']} aria-label={copy.whole}>
          <canvas
            ref={wholeRef}
            className={classes['canvas']}
            {...handlers.pointer}
          />
          <button type="button" className={classes['close']} onClick={close}>
            {copy.close}
          </button>
          <div className={classes['steers']}>
            {STEERS.map((how) => (
              <button
                key={how}
                type="button"
                className={classes['steer']}
                title={`${copy.steer[how]} (${STEER_KEYS[how].key})`}
                aria-pressed={how === 'centre' ? following : undefined}
                onClick={steers[how]}
              >
                {copy.steer[how]}
              </button>
            ))}
          </div>
          {forgetful && <p className={classes['note']}>{copy.forgetful}</p>}
        </dialog>
      )}
    </>
  );
}
