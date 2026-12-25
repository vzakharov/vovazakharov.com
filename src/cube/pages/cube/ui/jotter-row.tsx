import { type ReactNode, useId } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';
import type {
  Labeled,
  WithKey,
  WithOptionalClassName,
} from '@/kernel/shared/typings';

import classes from './jotter-row.module.scss';

/** One of the things in a row, what it is `called` where it is not seen, and what it looks like. */
type Choice = WithKey & { called: string; look: ReactNode };

type JotterRowProps = Required<WithOptionalClassName> &
  Labeled & {
    choices: readonly Choice[];
    /** The `key` of the one in use, which stands out. */
    inUse: string;
    onChoose: (key: string) => void;
  };

/** A row of things in the drawing dialog, to take one of; `label` says what they are. */
export function JotterRow({
  label,
  choices,
  inUse,
  onChoose,
  className,
}: JotterRowProps) {
  const id = useId();
  return (
    <fieldset className={cx(classes['row'], className)} aria-label={label}>
      {choices.map(({ key, called, look }) => (
        <label
          key={key}
          htmlFor={id + key}
          className={cx(classes['choice'], key === inUse && classes['inUse'])}
        >
          <input
            id={id + key}
            type="radio"
            name={id}
            className={classes['unseen']}
            aria-label={called}
            checked={key === inUse}
            onChange={() => {
              onChoose(key);
            }}
          />
          <span className={classes['standing']}>{look}</span>
        </label>
      ))}
    </fieldset>
  );
}
