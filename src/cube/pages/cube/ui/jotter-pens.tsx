import { useId } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';

import type { CarriedPen } from '@/cube/shared/backend-protocol';
import type { Held } from '@/cube/entities/world';

import type COPY from '../config/messages/en.json';
import classes from './jotter.module.scss';
import { PenIcon } from './pen-icon';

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
        const { room, ...inked } = pen;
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
              aria-label={copy.pen[pen.kind]
                .replace('{nth}', String(i + 1))
                .replace('{all}', String(pens.length))}
              checked={isInUse}
              onChange={() => {
                onTake(pen);
              }}
            />
            <PenIcon
              {...inked}
              className={cx(classes['standing'])}
              {...{ isInUse }}
            />
          </label>
        );
      })}
    </fieldset>
  );
}
