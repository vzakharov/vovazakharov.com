import { useEffect, useMemo, useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';

import { Cubles } from '@/cube/entities/cuble';
import { priceOf, sheetKey } from '@/cube/entities/world';
import { useTold } from '@/cube/widgets/session';

import { TaxToo, type WithAndTax, type WithDenials } from '../../../sale';
import type { WithJotterCopy } from '../../pens';
import {
  jottedOn,
  jottings,
  type SheetOut,
  type SheetShown,
  useJotted,
} from '../../sheets';
import { pilesOf } from '../../sheets/index.node-safe';
import { agreement } from './agreed';
import { Jotter } from './jotter';
import { PinConsent } from './pin-consent';
import classes from './sheet-in-hand.module.scss';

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
 * drawing, the button that has them pin it there for good, once they have agreed
 * to what that means.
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
  /** The sheet whose pinning waits for its player to agree to it; another one out is another question. */
  const [asked, setAsked] = useState<SheetOut | null>(null);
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
  const pin = (): void => {
    onPin();
    onClose();
  };
  const drawing = jottedOn(name);
  const price = pinIn === null ? null : priceOf('drawing', pinIn.n);
  const isShort = price !== null && purse.balance < price;
  const shown = price !== null && (
    <>
      <Cubles sum={price} label={cubles} />
      <TaxToo {...{ price, cubles, andTax }} />
    </>
  );
  return (
    <>
      <Jotter
        {...{
          sheet,
          drawing,
          piles,
          copy,
          how,
          lay,
          isLeaving,
          onSwap,
          onClose,
        }}
        {...pick(purse, 'pens')}
        onDraw={(drawn) => {
          jottings.draw(name, drawn);
        }}
      >
        {isShort && (
          <p className={classes['why']} aria-live="polite">
            {denials.short}
          </p>
        )}
        {price !== null && (
          <button
            type="button"
            className={classes['pin']}
            disabled={isShort || drawing.length === 0}
            onClick={() => {
              if (agreement.holds()) pin();
              else setAsked(out);
            }}
          >
            {fillSlots(copy.pin, { price: shown })}
          </button>
        )}
      </Jotter>
      {price !== null && asked === out && (
        <PinConsent
          {...{ copy }}
          price={shown}
          onAgree={(isForGood) => {
            if (isForGood) agreement.agree();
            setAsked(null);
            pin();
          }}
          onClose={() => {
            setAsked(null);
          }}
        />
      )}
    </>
  );
}
