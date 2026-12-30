'use client';

import { type ReactNode, useEffect, useLayoutEffect } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';
import type { LabeledBlock } from '@/kernel/shared/typings';

import { SHEET_SIZE, WHOLE_SHEET } from '@/cube/entities/world';
import type { WithPrinted } from '@/cube/features/paper';

import { cover } from '../../../screen';
import type { Going, PaperOut } from '../../sheets';
import classes from './held-paper.module.scss';
import { useHeldPlace } from './use-held-place';

const { wide } = SHEET_SIZE;
/** As large as its desk has room for a whole sheet: one cut shorter is held as near. */
const WIDTH = `min(100cqw, ${String((100 * wide) / WHOLE_SHEET.tall)}cqh)`;

/** Its `children` are the rows between the sheet and the buttons. */
type HeldPaperProps = Going &
  PaperOut &
  LabeledBlock &
  Partial<WithPrinted> & {
    isTurned?: boolean;
    /** What lies just where the sheet is seen. */
    paper: ReactNode;
    /** What can be done to the sheet, then with it, then the ways out. */
    tools: ReactNode;
    more: ReactNode;
    way: ReactNode;
  };

/**
 * A sheet of paper over the walk. The hands hold it where it is laid out here;
 * where there are no hands to, it lies here `flat`, on a desk that hides the
 * walk, and `paper` is all there is to see of it.
 */
export function HeldPaper({
  sheet,
  how,
  lay,
  isLeaving,
  isTurned = false,
  printed = null,
  label,
  paper,
  children,
  tools,
  more,
  way,
  onClose,
}: HeldPaperProps) {
  const { screenRef, deskRef, sheetRef, held } = useHeldPlace();
  const isFlat = how === 'flat';

  useEffect(() => {
    // The pointer goes free, so the mouse can reach the sheet.
    if (document.pointerLockElement !== null) document.exitPointerLock();
    screenRef.current?.showModal();
  }, [screenRef]);

  useEffect(() => (isFlat ? cover() : undefined), [isFlat]);

  // Ahead of the next frame, so that the ink is always here or in the scene.
  useLayoutEffect(() => {
    if (isLeaving || held === null) return;
    const isInked = printed === null && how === 'up' && !isTurned;
    lay({ sheet, held, isTurned, isInked, printed });
    return () => {
      lay(null);
    };
  }, [lay, isLeaving, sheet, held, isTurned, printed, how]);

  return (
    <dialog
      ref={screenRef}
      className={cx(
        classes['held'],
        isFlat && classes['flat'],
        isLeaving && classes['going'],
        isTurned && classes['turned'],
      )}
      aria-label={label}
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
            style={{
              width: WIDTH,
              aspectRatio: wide / (printed?.cut ?? WHOLE_SHEET).tall,
            }}
          >
            {paper}
          </div>
        </div>
        {children}
        <div className={classes['tools']}>{tools}</div>
        <div className={classes['more']}>{more}</div>
        <div className={classes['way']}>{way}</div>
      </div>
    </dialog>
  );
}
