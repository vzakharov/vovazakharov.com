'use client';

import { useEffect, useRef, useState } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';
import type { WithOptionalChildren } from '@/kernel/shared/typings';

import type { Drawing } from '@/cube/shared/backend-protocol';
import { sheetKey } from '@/cube/entities/world';
import { roomLeft, type WithDrawing } from '@/cube/features/paper';

<<<<<<< HEAD
import { roomLeft, type WithDrawing } from '../../../paper';
import { HeldPaper, PaperButton } from '../../held-paper';
=======
import { cover } from '../../../screen';
>>>>>>> origin/claude/creatures-roam-xqpryp
import { JotterPens, type WithNamedPens } from '../../pens';
import type { Going, SheetShown } from '../../sheets';
import type { WithPiles } from '../../sheets/index.node-safe';
import classes from './jotter.module.scss';
import { JotterBack } from './jotter-back';
import { JotterSheets } from './jotter-sheets';
import { type Jotting, openJotting } from './jotting';

type JotterProps = WithOptionalChildren &
  WithNamedPens &
  WithPiles &
  WithDrawing &
  SheetShown &
  Going & {
    /** Hears what the sheet has on it after a stroke, an undo or a clearing. */
    onDraw: (drawing: Drawing) => void;
  };

/** The pen taken last, by its place in the set of the sheet it was taken for: a cubon's, or the player's own. */
type Taken = { cubon: string | undefined; penAt: number };

/**
 * A sheet of the player's over the walk, with `pens` to draw on it, the first
 * of them until another is taken, or a line that there are none. It is drawn on
 * once it is up in the hands. Under it, the player's other `piles` of sheets,
 * the ways to undo, to clear it, to turn it over and to be done, and among them
 * `children`, for what else can be done with the sheet.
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
  const dryRef = useRef<HTMLCanvasElement>(null);
  const wetRef = useRef<HTMLCanvasElement>(null);
  const jottingRef = useRef<Jotting | null>(null);
  /** What the sheet had on it before it was cleared, for an undo to bring back. */
  const [cleared, setCleared] = useState<Drawing>([]);
  const [taken, setTaken] = useState<Taken>({ cubon: undefined, penAt: 0 });
  const [isTurned, setIsTurned] = useState(false);
  const { cubon } = sheet;
  const nth = taken.cubon === cubon ? taken.penAt : 0;
  const pen = pens[nth] ?? null;
  const name = sheetKey(sheet);
  const isFlat = how === 'flat';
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
  const idle = isTurned && classes['idle'];
  return (
    <HeldPaper
      {...{ sheet, how, lay, isLeaving, isTurned, onClose }}
      label={copy.title}
      paper={
        <>
          <canvas
            ref={dryRef}
            className={classes['layer']}
            aria-label={copy.sheet}
          />
          <canvas
            ref={wetRef}
            className={cx(classes['layer'], pen !== null && classes['drawnOn'])}
            aria-label={copy.nib}
          />
          {isFlat && isTurned && (
            <JotterBack {...{ name }} className={cx(classes['layer'])} />
          )}
          {roomLeft(drawing) === 0 && !isTurned && (
            <output className={classes['full']}>{copy.full}</output>
          )}
        </>
      }
      tools={
        <>
          <PaperButton
            disabled={isBlank && cleared.length === 0}
            onClick={undo}
          >
            {copy.undo}
          </PaperButton>
          <PaperButton
            disabled={isBlank}
            onClick={() => {
              setCleared(drawing);
              onDraw([]);
            }}
          >
            {copy.clear}
          </PaperButton>
        </>
      }
      more={children}
      way={
        <>
          <PaperButton
            onClick={() => {
              setIsTurned(!isTurned);
            }}
          >
            {copy.turn}
          </PaperButton>
          <PaperButton onClick={onClose}>{copy.done}</PaperButton>
        </>
      }
    >
      <JotterSheets
        {...{ piles, sheet, copy }}
        onSwap={(next) => {
          setCleared([]);
          setIsTurned(false);
          onSwap(next);
        }}
      />
      {pen === null ? (
        <p className={cx(classes['penless'], idle)}>{copy.penless}</p>
      ) : (
        <JotterPens
          {...{ pens, copy }}
          className={cx(classes['pens'], idle)}
          inUse={nth}
          onTake={(next) => {
            setTaken({ cubon, penAt: next });
          }}
        />
      )}
    </HeldPaper>
  );
}
