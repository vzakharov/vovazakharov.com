import { useId } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';

import type { CarriedPen, Inked } from '@/cube/shared/backend-protocol';
import { cssRgb, hex } from '@/cube/shared/lib/colour';
import type { Held } from '@/cube/entities/world';

import type COPY from '../config/messages/en.json';
import classes from './jotter-pens.module.scss';

/** A biro of `ink`, point down, its cap on unless it is `isInUse`. */
function Biro({ ink, isInUse }: Inked & { isInUse: boolean }) {
  return (
    <svg
      className={classes['biro']}
      viewBox="0 0 24 64"
      fill={cssRgb(hex(ink))}
      aria-hidden
    >
      <rect x="8.5" y="2" width="7" height="8" rx="2" />
      <rect className={classes['barrel']} x="7" y="7" width="10" height="36" />
      <rect x="11" y="9" width="2" height="34" />
      {isInUse ? (
        <>
          <path className={classes['tip']} d="M10.5 52h3L12 61z" />
          <path d="M7 43h10l-3 11h-4z" />
        </>
      ) : (
        <>
          <rect x="6" y="34" width="12" height="28" rx="3" />
          <rect x="17" y="35" width="2.6" height="18" rx="1.3" />
        </>
      )}
    </svg>
  );
}

export type WithPens = { pens: Held['pens'] };

export type WithJotterCopy = { copy: (typeof COPY)['jotter'] };

type JotterPensProps = WithPens &
  WithJotterCopy & {
    /** The one of `pens` that draws. */
    inUse: CarriedPen;
    onTake: (pen: CarriedPen) => void;
  };

/** The pens a player carries, in the order found, to take one of. */
export function JotterPens({ pens, inUse, copy, onTake }: JotterPensProps) {
  const id = useId();
  return (
    <fieldset className={classes['pens']} aria-label={copy.pens}>
      {pens.map((pen, i) => {
        const { room, ink } = pen;
        const isInUse = room === inUse.room;
        return (
          <label
            key={room}
            htmlFor={id + room}
            className={cx(classes['pen'], isInUse && classes['inUse'])}
          >
            <input
              id={id + room}
              type="radio"
              name={id}
              className={classes['unseen']}
              aria-label={copy.pen
                .replace('{nth}', String(i + 1))
                .replace('{all}', String(pens.length))}
              checked={isInUse}
              onChange={() => {
                onTake(pen);
              }}
            />
            <Biro {...{ ink, isInUse }} />
          </label>
        );
      })}
    </fieldset>
  );
}
