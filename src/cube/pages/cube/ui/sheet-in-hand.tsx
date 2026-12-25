import { useEffect } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { pick } from '@/kernel/shared/lib/collections';
import type { WithOnClose } from '@/kernel/shared/typings';

import { pinPriceOf, roomKey } from '@/cube/entities/world';

import type COPY from '../config/messages/en.json';
import { Cubles, type WithCubles } from './cubles-mark';
import { Jotter } from './jotter';
import classes from './sheet-in-hand.module.scss';
import { type Denials, useAsked } from './use-asked';
import { useJotted } from './use-jotted';
import type { SheetOut } from './use-sheet';
import { useTold } from './use-world';

type SheetInHandProps = WithOnClose &
  WithCubles & {
    /** What is to be done with the sheet; null while it is in the pocket. */
    out: SheetOut | null;
    denials: Denials;
    copy: (typeof COPY)['jotter'];
  };

/**
 * The player's sheet of paper before them, to jot on, and, by the place for a
 * drawing, the button that pins it there for good.
 */
export function SheetInHand({
  out,
  denials,
  cubles,
  copy,
  onClose,
}: SheetInHandProps) {
  const { purse } = useTold();
  const held = purse?.sheet ?? null;
  const sheet = held === null ? null : `${held.room}/${String(held.beat)}`;
  const { drawing, draw, clear } = useJotted(sheet);
  const { ask, forget, asking, refusal } = useAsked(denials);

  // Pinned from another page, or its player signed out: there is no sheet to hold.
  const isGone = out !== null && sheet === null;
  useEffect(() => {
    if (isGone) onClose();
  }, [isGone, onClose]);

  if (out === null || purse === null || sheet === null) return null;
  const { pinIn } = out;
  const pinnable = () => {
    if (pinIn === null) return null;
    const price = pinPriceOf(pinIn.n);
    const isShort = purse.balance < price;
    const why = refusal ?? (isShort ? denials.short : null);
    return (
      <>
        {why !== null && (
          <p className={classes['why']} aria-live="polite">
            {why}
          </p>
        )}
        <button
          type="button"
          className={classes['pin']}
          disabled={isShort || asking || drawing.length === 0}
          onClick={() => {
            ask({ do: 'pin', room: roomKey(pinIn), strokes: drawing }, () => {
              clear();
              onClose();
            });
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
      {...{ sheet, drawing, copy }}
      {...pick(purse, 'pens')}
      onDraw={draw}
      onClose={() => {
        forget();
        onClose();
      }}
    >
      {pinnable()}
    </Jotter>
  );
}
