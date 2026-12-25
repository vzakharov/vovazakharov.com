import { useId } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';

import type { CarriedPen, Inked } from '@/cube/shared/backend-protocol';
import { cssRgb, hex } from '@/cube/shared/lib/colour';
import type { Held } from '@/cube/entities/world';

import type COPY from '../config/messages/en.json';
import classes from './jotter.module.scss';

/** A biro of `ink`, point down, its cap on unless it is `isInUse`. */
function Biro({ ink, isInUse }: Inked & { isInUse: boolean }) {
  return (
    <svg
      className={classes['biro']}
      viewBox="0 0 24 64"
      fill={cssRgb(hex(ink))}
      aria-hidden
    >
      <rect x="9" y="1" width="6" height="7" rx="2" />
      <rect className={classes['barrel']} x="8" y="5" width="8" height="42" />
      <rect x="11.2" y="8" width="1.6" height="38" />
      {isInUse ? (
        <>
          <path className={classes['tip']} d="M10.8 54h2.4L12 62z" />
          <path d="M8 46h8l-2.4 10h-3.2z" />
        </>
      ) : (
        <>
          <path d="M16.6 40.5h2.6v15h-1.4v-12h-1.2z" />
          <rect x="7" y="40" width="10" height="23" rx="2.5" />
        </>
      )}
    </svg>
  );
}

export type WithJotterCopy = { copy: (typeof COPY)['jotter'] };

/** The pens a player carries, and the words to name them by. */
export type WithNamedPens = WithJotterCopy & { pens: Held['pens'] };

type JotterPensProps = WithNamedPens & {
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
