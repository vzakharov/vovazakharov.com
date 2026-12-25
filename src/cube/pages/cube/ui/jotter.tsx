'use client';

import { useEffect, useRef, useState } from 'react';

import type {
  WithOnClose,
  WithOptionalChildren,
} from '@/kernel/shared/typings';

import { type Drawing, JOTTED_ON } from '@/cube/shared/backend-protocol';

import type COPY from '../config/messages/en.json';
import { inkLeft } from '../lib/pen';
import { cover } from './covered';
import classes from './jotter.module.scss';
import { type Jotting, openJotting } from './jotting';

const { wide, tall } = JOTTED_ON;
/** As large as its desk has room for, at the sheet's own proportions. */
const LAID_OUT = {
  width: `min(100cqw, ${String((100 * wide) / tall)}cqh)`,
  aspectRatio: wide / tall,
};

type JotterProps = WithOnClose &
  WithOptionalChildren & {
    /** Which sheet it is: it is creased its own way. */
    sheet: string;
    /** What is on the sheet: `[]` for a blank one. */
    drawing: Drawing;
    /** Hears what the sheet has on it after a stroke, an undo or a clearing. */
    onDraw: (drawing: Drawing) => void;
    copy: (typeof COPY)['jotter'];
  };

/**
 * The sheet in the player's hands, over the whole screen, with one pen to draw
 * on it. Under it, the ways to undo, to clear it and to be done, and among them
 * `children`, for what else can be done with the sheet.
 */
export function Jotter({
  sheet,
  drawing,
  copy,
  children,
  onDraw,
  onClose,
}: JotterProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dryRef = useRef<HTMLCanvasElement>(null);
  const wetRef = useRef<HTMLCanvasElement>(null);
  const jottingRef = useRef<Jotting | null>(null);
  /** What the sheet had on it before it was cleared, for an undo to bring back. */
  const [cleared, setCleared] = useState<Drawing>([]);

  const undo = (): void => {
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
    dialogRef.current?.showModal();
    return cover();
  }, []);

  useEffect(() => {
    const [dry, wet] = [dryRef.current, wetRef.current];
    if (dry === null || wet === null) return;
    const jotting = openJotting({ dry, wet }, sheet, (drawn) => {
      onDrawRef.current(drawn);
    });
    jottingRef.current = jotting;
    return () => {
      jottingRef.current = null;
      jotting.dispose();
    };
  }, [sheet]);

  useEffect(() => {
    jottingRef.current?.show(drawing);
  }, [drawing, sheet]);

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
      ref={dialogRef}
      className={classes['jotter']}
      aria-label={copy.title}
      {...{ onClose }}
    >
      {/* Focusable, so that a key pressed after a click on it is the dialog's. */}
      <div className={classes['body']} tabIndex={-1}>
        <div className={classes['desk']}>
          <div className={classes['sheet']} style={LAID_OUT}>
            <canvas
              ref={dryRef}
              className={classes['layer']}
              aria-label={copy.sheet}
            />
            <canvas
              ref={wetRef}
              className={classes['layer']}
              aria-label={copy.pen}
            />
            {inkLeft(drawing) === 0 && (
              <output className={classes['dry']}>{copy.dry}</output>
            )}
          </div>
        </div>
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
        <form method="dialog" className={classes['way']}>
          <button type="submit" className={classes['quiet']}>
            {copy.done}
          </button>
        </form>
      </div>
    </dialog>
  );
}
