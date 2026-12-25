'use client';

import { useId } from 'react';

import classes from './insides.module.scss';

type DiceProps = {
  number: string;
  onType: (number: string) => void;
  /** Has another number found for the same words. */
  onThrow: () => void;
};

const NAME = 'Dice number';

/** The number everything the words leave open is thrown from. */
export function Dice({ number, onType, onThrow }: DiceProps) {
  const id = useId();
  return (
    <div className={classes['dials']}>
      <label htmlFor={id}>
        <span>{NAME}</span>
        <input
          key={number}
          {...{ id }}
          aria-label={NAME}
          inputMode="numeric"
          autoComplete="off"
          maxLength={12}
          defaultValue={number}
          onBlur={({ target }) => {
            const digits = target.value.replaceAll(/\D/g, '');
            if (digits !== '' && digits !== number) onType(digits);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
        />
      </label>
      <button type="button" className={classes['act']} onClick={onThrow}>
        Same words, other dice
      </button>
    </div>
  );
}
