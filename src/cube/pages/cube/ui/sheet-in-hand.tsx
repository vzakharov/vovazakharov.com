import { useEffect } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';

import { priceOf } from '@/cube/entities/world';

import { sheetName } from '../lib/sheet-paper';
import { Cubles, type WithCubles } from './cubles-mark';
import { Jotter } from './jotter';
import type { WithJotterCopy } from './jotter-pens';
import classes from './sheet-in-hand.module.scss';
import type { WithDenials } from './use-asked';
import { useJotted } from './use-jotted';
import type { SheetOut, SheetShown } from './use-sheet';
import { useTold } from './use-world';

type SheetInHandProps = WithCubles &
  WithDenials &
  WithJotterCopy &
  SheetShown & {
    /** What is to be done with the sheet; null while it is in the pocket. */
    out: SheetOut | null;
    /** Has it pinned up where the player stands. */
    onPin: () => void;
  };

/**
 * The player's sheet of paper before them, to jot on, and, by the place for a
 * drawing, the button that has them pin it there for good.
 */
export function SheetInHand({
  out,
  how,
  lay,
  denials,
  cubles,
  copy,
  onPin,
  onClose,
}: SheetInHandProps) {
  const { purse } = useTold();
  const held = purse?.sheet ?? null;
  const sheet = held === null ? null : sheetName(held);
  const { drawing, draw } = useJotted(sheet);

  // Pinned from another page, or its player signed out: there is no sheet to hold.
  const isGone = out !== null && sheet === null;
  useEffect(() => {
    if (isGone) onClose();
  }, [isGone, onClose]);

  if (out === null || purse === null || sheet === null) return null;
  const { pinIn, isLeaving } = out;
  const pinnable = () => {
    if (pinIn === null) return null;
    const price = priceOf('drawing', pinIn.n);
    const isShort = purse.balance < price;
    return (
      <>
        {isShort && (
          <p className={classes['why']} aria-live="polite">
            {denials.short}
          </p>
        )}
        <button
          type="button"
          className={classes['pin']}
          disabled={isShort || drawing.length === 0}
          onClick={() => {
            onPin();
            onClose();
          }}
        >
          {fillSlots(copy.pin, {
            price: <Cubles sum={price} label={cubles} />,
          })}
        </button>
      </>
    );
  };
  return (
    <Jotter
      {...{ sheet, drawing, copy, how, lay, isLeaving, onClose }}
      {...pick(purse, 'pens')}
      onDraw={draw}
    >
      {pinnable()}
    </Jotter>
  );
}
