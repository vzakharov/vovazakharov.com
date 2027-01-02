'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { z } from 'zod';

import { pick } from '@/kernel/shared/lib/collections';
import type { Sized, WithChildren } from '@/kernel/shared/typings';

import { installConsole } from '@/cube/shared/console';
import { keeping } from '@/cube/shared/keeping';
import { WALK_SPEED } from '@/cube/shared/lib/body';
import { useKeyPress } from '@/cube/shared/lib/key-press';
import { farSideOf, standsOn } from '@/cube/entities/world';

import { MapCanvas, sizeOf } from '../../canvas';
import {
  centredOn,
  floorPlanAmong,
  mapEnabled,
  plantedAtlas,
  sideWithin,
} from '../../chart';
import { chooseMapStyle, drawingOf, type Told } from '../../drawing';
import { ScaleBar } from '../../scale';
import { type Charting, sighted } from '../../sight';
import {
  type Steer,
  type Steered,
  steered,
  STEERS,
  zoomedSide,
} from '../model/steer';
import classes from './atlas.module.scss';
import { gestures } from './gestures';
import { Glyph } from './glyph';

/** What a player types after `cube.map` to have the map shown, hidden, or as the floor has it. */
const showingSchema = z.enum(['on', 'off', 'default']);
const SHOWS: Record<z.infer<typeof showingSchema>, boolean | null> = {
  on: true,
  off: false,
  default: null,
};

/** The key that switches between the corner map and the whole floor. */
const SWITCH = 'KeyM';

/** The size the corner is drawn by, stretched over its share of the screen, and what a room's side takes of it. */
const CORNER: Sized = { width: 168, height: 168 };
const CORNER_SIDE = 18;
/** The pixels a room's side takes on opening the whole floor. */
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
  /** What the whole floor's scale counts. */
  scale: string;
};

type AtlasProps = Charting &
  Told &
  WithChildren & {
    copy: AtlasCopy;
    /** Whether to offer a button for the key a touch screen lacks. */
    touch: boolean;
    /** Hears whether the whole floor is open, once it is or no longer is. */
    onWhole: (isWhole: boolean) => void;
  };

/**
 * The corner map opens from floor 5. M or a press opens the whole floor.
 * The map records what the eye sees every frame, even when hidden. `children`
 * is what the open whole floor takes the place of.
 */
export function Atlas({
  here,
  lots,
  deeds,
  isLaid,
  isHeld,
  copy,
  touch,
  onWhole,
  children,
}: AtlasProps) {
  const [showing, setShowing] = useState(false);
  const [whole, setWhole] = useState(false);
  const [forgetful, setForgetful] = useState(false);
  const isWhole = showing && whole;
  /** The view's `followsEye`, as state, so `centre` shows it pressed. */
  const [following, setFollowing] = useState(true);
  /** How long the player walks a pixel of the whole floor. */
  const [secondsAPixel, setSecondsAPixel] = useState<number | null>(null);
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

  useEffect(() => {
    if (!isWhole) return;
    onWhole(true);
    return () => {
      onWhole(false);
    };
  }, [isWhole, onWhole]);

  // Each opening of the whole floor starts at the eye.
  useEffect(() => {
    if (whole) return;
    steeredRef.current = null;
  }, [whole]);

  useEffect(() => {
    const store = plantedAtlas();
    /** Whether `cube.map` last left the map on for this player, null where it is left to the floor. */
    const choice = (): boolean | null => keeping.isOn('map');
    let floor = 0;
    const installed = installConsole({
      ...pick(store, 'export', 'import'),
      map: (to: unknown = mapEnabled(floor, choice()) ? 'off' : 'on') => {
        const word = showingSchema.parse(to);
        keeping.set('map', SHOWS[word]);
        return word;
      },
      mapStyle: chooseMapStyle,
    });
    const draw = drawingOf(store, { lots, deeds, isLaid, isHeld });
    let frame = 0;
    /** The corner's room side, which its zoom keys change for the page's life. */
    let cornerSide = CORNER_SIDE;
    const tick = () => {
      const now = here();
      floor = now?.pose.n ?? 0;
      const visible = now !== null && mapEnabled(floor, choice());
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
        const plan = floorPlanAmong(lots());
        const { sees, ...charted } = sighted(plan, pose, now, behind);
        store.remember(pose.n, charted);
        store.walk(standsOn(plan.slants, pose));
        if (opened !== null) store.open(opened);
        // The corner zooms by the keys the whole floor would take, while it is shut.
        for (const how of wholeCanvas === null ? asked : []) {
          if (how === 'in' || how === 'out') {
            cornerSide = zoomedSide(cornerSide, how, pose.n, CORNER);
          }
        }
        const side = sideWithin(cornerSide, pose.n, CORNER);
        const players = { pose, sees, walkers };
        draw(cornerRef.current, players, centredOn(pose, pose, side), CORNER);
        if (wholeCanvas !== null) {
          const wholeSize = sizeOf(wholeCanvas);
          const step = (was: Steered | null, how: Steer | null) =>
            steered(was, how, pose, wholeSize, WHOLE_SIDE);
          let shown = step(steeredRef.current, null);
          for (const how of asked) shown = step(shown, how);
          steeredRef.current = shown;
          setFollowing(shown.followsEye);
          const pace = shown.view.side * WALK_SPEED * pose.scale;
          setSecondsAPixel(1 / pace);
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
  }, [here, lots, deeds, isLaid, isHeld]);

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
    if (!isWhole || canvas === null) return;
    return handlers.bind(canvas);
  }, [handlers, isWhole]);

  return (
    <>
      {touch && showing && (
        <button type="button" className={classes['toggle']} onClick={switched}>
          {copy.toggle}
        </button>
      )}
      {showing && !whole && (
        <div className={classes['corner']}>
          <MapCanvas ref={cornerRef} aria-label={copy.whole} />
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
      {isWhole ? (
        <dialog open className={classes['whole']} aria-label={copy.whole}>
          <MapCanvas ref={wholeRef} {...handlers.pointer} />
          <button
            type="button"
            className={classes['close']}
            title={copy.close}
            aria-label={copy.close}
            onClick={close}
          >
            <Glyph of="close" />
          </button>
          <div className={classes['bar']}>
            {forgetful && <p className={classes['note']}>{copy.forgetful}</p>}
            <div className={classes['foot']}>
              <div className={classes['scale']}>
                {secondsAPixel !== null && (
                  <ScaleBar {...{ secondsAPixel }} label={copy.scale} />
                )}
              </div>
              {STEERS.map((how) => (
                <button
                  key={how}
                  type="button"
                  className={classes['steer']}
                  title={`${copy.steer[how]} (${STEER_KEYS[how].key})`}
                  aria-label={copy.steer[how]}
                  aria-pressed={how === 'centre' ? following : undefined}
                  onClick={steers[how]}
                >
                  <Glyph of={how} />
                </button>
              ))}
            </div>
          </div>
        </dialog>
      ) : (
        children
      )}
    </>
  );
}
