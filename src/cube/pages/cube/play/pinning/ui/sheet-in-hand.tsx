import { useEffect, useMemo, useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';

import { Cubles } from '@/cube/entities/cuble';
import { sheetKey } from '@/cube/entities/world';
import { pensFor, pinPriceOf } from '@/cube/features/cubons';
import { useTold } from '@/cube/widgets/session';

import { TaxToo, type WithAndTax, type WithDenials } from '../../../sale';
<<<<<<< HEAD:src/cube/pages/cube/play/pinning/ui/sheet-in-hand.tsx
import { PaperButton } from '../../held-paper';
import { Jotter } from '../../jotter';
=======
import { agreement, PinConsent } from '../../consent';
>>>>>>> origin/claude/creatures-roam-xqpryp:src/cube/pages/cube/play/jotter/ui/sheet-in-hand.tsx
import type { WithJotterCopy } from '../../pens';
import {
  jottedOn,
  jottings,
  type SheetOut,
  type SheetShown,
  useJotted,
} from '../../sheets';
import { pilesOf } from '../../sheets/index.node-safe';
<<<<<<< HEAD:src/cube/pages/cube/play/pinning/ui/sheet-in-hand.tsx
import { PinConsent } from './pin-consent';
=======
import { Jotter } from './jotter';
>>>>>>> origin/claude/creatures-roam-xqpryp:src/cube/pages/cube/play/jotter/ui/sheet-in-hand.tsx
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
  const { sheets, pens: ownPens } = purse ?? {};
  const piles = useMemo(() => pilesOf(sheets ?? [], jotted), [sheets, jotted]);
  const sheet = out?.sheet ?? null;
  const name = sheet === null ? null : sheetKey(sheet);
  const pens = useMemo(
    () => (sheet === null ? [] : pensFor(sheet, ownPens ?? [])),
    [sheet, ownPens],
  );

  // Pinned from another page, or its player signed out: there is no sheet to hold.
  const isGone =
    name !== null && sheets?.some((own) => sheetKey(own) === name) !== true;
  useEffect(() => {
    if (isGone) onClose();
  }, [isGone, onClose]);

  if (out === null || purse === null || name === null || isGone) return null;
<<<<<<< HEAD:src/cube/pages/cube/play/pinning/ui/sheet-in-hand.tsx
  const { pinIn, isLeaving } = out;
=======
  const { sheet, pinIn, isLeaving } = out;
  const pin = (): void => {
    onPin();
    onClose();
  };
>>>>>>> origin/claude/creatures-roam-xqpryp:src/cube/pages/cube/play/jotter/ui/sheet-in-hand.tsx
  const drawing = jottedOn(name);
  const price = pinIn === null ? null : pinPriceOf(out.sheet, pinIn.n);
  const isShort = price !== null && purse.balance < price;
  const isTooHigh = pinIn !== null && price === null;
  const shown = price !== null && (
    <>
      {price === 0 ? copy.free : <Cubles sum={price} label={cubles} />}
      <TaxToo {...{ price, cubles, andTax }} />
    </>
  );
  return (
    <>
      <Jotter
        {...pick(out, 'sheet')}
        {...{
          drawing,
          pens,
          piles,
          copy,
          how,
          lay,
          isLeaving,
          onSwap,
          onClose,
        }}
        onDraw={(drawn) => {
          jottings.draw(name, drawn);
        }}
      >
        {(isShort || isTooHigh) && (
          <p className={classes['why']} aria-live="polite">
            {denials[isShort ? 'short' : 'too-high']}
          </p>
        )}
        {price !== null && (
          <PaperButton
            isMain
            disabled={isShort || drawing.length === 0}
            onClick={() => {
              if (agreement.holds()) pin();
              else setAsked(out);
            }}
          >
            {fillSlots(copy.pin, { price: shown })}
          </PaperButton>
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
