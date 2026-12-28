import { useEffect, useMemo } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';

import { Cubles } from '@/cube/entities/cuble';
import { priceOf, sheetKey } from '@/cube/entities/world';
import { useTold } from '@/cube/widgets/session';

import { pilesOf } from '../lib/piles';
import { Jotter } from './jotter';
import type { WithJotterCopy } from './jotter-pens';
import classes from './sheet-in-hand.module.scss';
import { TaxToo, type WithAndTax } from './tax-too';
import type { WithDenials } from './use-asked';
import { jottedOn, jottings, useJotted } from './use-jotted';
import type { SheetOut, SheetShown } from './use-sheet';

type SheetInHandProps = WithAndTax &
  WithDenials &
  WithJotterCopy &
  SheetShown & {
    /** The sheet, and what is to be done with it; null while all are in the pocket. */
    out: SheetOut | null;
    /** Has it pinned up where the player stands. */
    onPin: () => void;
  };

/**
 * A sheet of the player's before them, to jot on, and, by the place for a
 * drawing, the button that has them pin it there for good.
 */
export function SheetInHand({
  out,
  how,
  lay,
  denials,
  cubles,
  andTax,
  copy,
  onPin,
  onSwap,
  onClose,
}: SheetInHandProps) {
  const { purse } = useTold();
  const jotted = useJotted();
  const sheets = purse?.sheets;
  const piles = useMemo(() => pilesOf(sheets ?? [], jotted), [sheets, jotted]);
  const name = out === null ? null : sheetKey(out.sheet);

  // Pinned from another page, or its player signed out: there is no sheet to hold.
  const isGone =
    name !== null && sheets?.some((own) => sheetKey(own) === name) !== true;
  useEffect(() => {
    if (isGone) onClose();
  }, [isGone, onClose]);

  if (out === null || purse === null || name === null || isGone) return null;
  const { sheet, pinIn, isLeaving } = out;
  const drawing = jottedOn(name);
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
          <TaxToo {...{ price, cubles, andTax }} />
        </button>
      </>
    );
  };
  return (
    <Jotter
      {...{ sheet, drawing, piles, copy, how, lay, isLeaving, onSwap, onClose }}
      {...pick(purse, 'pens')}
      onDraw={(drawn) => {
        jottings.draw(name, drawn);
      }}
    >
      {pinnable()}
    </Jotter>
  );
}
