'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';
import type { WithOptionalChildren } from '@/kernel/shared/typings';

import { type Drawing, JOTTED_ON } from '@/cube/shared/backend-protocol';
import { sheetKey } from '@/cube/entities/world';

import type { WithDrawing } from '../lib/drawings';
import { roomLeft } from '../lib/pen';
import type { WithPiles } from '../lib/piles';
import { cover } from './covered';
import classes from './jotter.module.scss';
import { JotterBack } from './jotter-back';
import { JotterPens, type WithNamedPens } from './jotter-pens';
import { JotterSheets } from './jotter-sheets';
import { type Jotting, openJotting } from './jotting';
import { useHeldPlace } from './use-held-place';
import type { Going, SheetShown } from './use-sheet';

const { wide, tall } = JOTTED_ON;
/** As large as its desk has room for, at the sheet's own proportions. */
const LAID_OUT = {
  width: `min(100cqw, ${String((100 * wide) / tall)}cqh)`,
  aspectRatio: wide / tall,
};

type JotterProps = WithOptionalChildren &
  WithNamedPens &
  WithPiles &
  WithDrawing &
  SheetShown &
  Going & {
    /** Hears what the sheet has on it after a stroke, an undo or a clearing. */
    onDraw: (drawing: Drawing) => void;
  };

/**
 * A sheet of the player's over the walk, with `pens` to draw on it, the first
 * of them until another is taken, or a line that there are none. The hands hold
 * it where it is laid out here, and it is drawn on once it is up; where there
 * are no hands to, it lies here `flat`, on a desk that hides the walk. Under it,
 * the player's other `piles` of sheets, the ways to undo, to clear it, to turn
 * it over and to be done, and among them `children`, for what else can be done
 * with the sheet.
 */
export function Jotter({
  sheet,
  drawing,
  pens,
  piles,
  copy,
  children,
  how,
  lay,
  isLeaving,
  onDraw,
  onSwap,
  onClose,
}: JotterProps) {
  const { screenRef, deskRef, sheetRef, held } = useHeldPlace();
  const dryRef = useRef<HTMLCanvasElement>(null);
  const wetRef = useRef<HTMLCanvasElement>(null);
  const jottingRef = useRef<Jotting | null>(null);
  /** What the sheet had on it before it was cleared, for an undo to bring back. */
  const [cleared, setCleared] = useState<Drawing>([]);
  /** The room the pen taken last was found in. */
  const [taken, setTaken] = useState<string | null>(null);
  const [isTurned, setIsTurned] = useState(false);
  const pen = pens.find(({ room }) => room === taken) ?? pens[0] ?? null;
  const isFlat = how === 'flat';
  const name = sheetKey(sheet);
  const paper = isFlat ? name : null;

  const undo = (): void => {
    if (isTurned) return;
    if (drawing.length > 0) {
      onDraw(drawing.slice(0, -1));
    } else if (cleared.length > 0) {
      onDraw(cleared);
      setCleared([]);
    }
  };

  const onDrawRef = useRef(onDraw);
  const undoRef = useRef(undo);
  useEffect(() => {
    onDrawRef.current = onDraw;
    undoRef.current = undo;
  });

  useEffect(() => {
    // The pointer goes free, so the mouse can reach the sheet.
    if (document.pointerLockElement !== null) document.exitPointerLock();
    screenRef.current?.showModal();
  }, [screenRef]);

  useEffect(() => (isFlat ? cover() : undefined), [isFlat]);

  // Ahead of the next frame, so that the ink is always here or in the scene.
  useLayoutEffect(() => {
    if (isLeaving || held === null) return;
    lay({ sheet, held, isTurned, isInked: how === 'up' && !isTurned });
    return () => {
      lay(null);
    };
  }, [lay, isLeaving, sheet, held, isTurned, how]);

  useEffect(() => {
    const [dry, wet] = [dryRef.current, wetRef.current];
    if (dry === null || wet === null) return;
    const jotting = openJotting({ dry, wet }, paper, (drawn) => {
      onDrawRef.current(drawn);
    });
    jottingRef.current = jotting;
    return () => {
      jottingRef.current = null;
      jotting.dispose();
    };
  }, [name, paper]);

  useEffect(() => {
    jottingRef.current?.show(drawing);
  }, [drawing, name, paper]);

  useEffect(() => {
    jottingRef.current?.take(pen);
  }, [pen, name, paper]);

  useEffect(() => {
    const press = (event: KeyboardEvent): void => {
      const { key, ctrlKey, metaKey, shiftKey, altKey } = event;
      if (key.toLowerCase() !== 'z' || !(ctrlKey || metaKey)) return;
      if (shiftKey || altKey) return;
      event.preventDefault();
      undoRef.current();
    };
    globalThis.addEventListener('keydown', press);
    return () => {
      globalThis.removeEventListener('keydown', press);
    };
  }, []);

  const isBlank = drawing.length === 0;
  return (
    <dialog
      ref={screenRef}
      className={cx(
        classes['jotter'],
        isFlat && classes['flat'],
        isLeaving && classes['going'],
        isTurned && classes['turned'],
      )}
      aria-label={copy.title}
      // It goes once the hands have the sheet to take down, not at once.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      {...{ onClose }}
    >
      {/* Focusable, so that a key pressed after a click on it is the dialog's. */}
      <div className={classes['body']} tabIndex={-1}>
        <div ref={deskRef} className={classes['desk']}>
          <div
            ref={sheetRef}
            className={cx(
              classes['sheet'],
              how === 'coming' && classes['away'],
            )}
            style={LAID_OUT}
          >
            <canvas
              ref={dryRef}
              className={classes['layer']}
              aria-label={copy.sheet}
            />
            <canvas
              ref={wetRef}
              className={cx(
                classes['layer'],
                pen !== null && classes['drawnOn'],
              )}
              aria-label={copy.nib}
            />
            {isFlat && isTurned && (
              <JotterBack {...{ name }} className={cx(classes['layer'])} />
            )}
            {roomLeft(drawing) === 0 && !isTurned && (
              <output className={classes['full']}>{copy.full}</output>
            )}
          </div>
        </div>
        <JotterSheets
          {...{ piles, sheet, copy }}
          onSwap={(next) => {
            setCleared([]);
            setIsTurned(false);
            onSwap(next);
          }}
        />
        {pen === null ? (
          <p className={classes['penless']}>{copy.penless}</p>
        ) : (
          <JotterPens
            {...{ pens, copy }}
            className={classes['pens'] ?? ''}
            inUse={pen}
            onTake={setTaken}
          />
        )}
        <div className={classes['tools']}>
          <button
            type="button"
            className={classes['quiet']}
            disabled={isBlank && cleared.length === 0}
            onClick={undo}
          >
            {copy.undo}
          </button>
          <button
            type="button"
            className={classes['quiet']}
            disabled={isBlank}
            onClick={() => {
              setCleared(drawing);
              onDraw([]);
            }}
          >
            {copy.clear}
          </button>
        </div>
        <div className={classes['more']}>{children}</div>
        <div className={classes['way']}>
          <button
            type="button"
            className={classes['quiet']}
            onClick={() => {
              setIsTurned(!isTurned);
            }}
          >
            {copy.turn}
          </button>
          <button type="button" className={classes['quiet']} onClick={onClose}>
            {copy.done}
          </button>
        </div>
      </div>
    </dialog>
  );
}
