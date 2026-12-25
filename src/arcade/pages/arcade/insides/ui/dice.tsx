'use client';

import { useId } from 'react';

import { Dials, Press } from '../../parts';

type DiceProps = {
  digits: string;
  onType: (number: string) => void;
  /** Has another number found for the same words. */
  onThrow: () => void;
};

const NAME = 'Dice number';

/** The digits of the longest number any machine is known by: one at the bottom of the cube. */
const MOST_DIGITS = 48;

/** The number everything the words leave open is thrown from. */
export function Dice({ digits, onType, onThrow }: DiceProps) {
  const id = useId();
  return (
    <Dials>
      <label htmlFor={id}>
        <span>{NAME}</span>
        <input
          key={digits}
          {...{ id }}
          aria-label={NAME}
          inputMode="numeric"
          autoComplete="off"
          maxLength={MOST_DIGITS}
          defaultValue={digits}
          onBlur={({ target }) => {
            const typed = target.value.replaceAll(/\D/g, '');
            if (typed !== '' && typed !== digits) onType(typed);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
        />
      </label>
      <Press onPress={onThrow}>Same words, other dice</Press>
    </Dials>
  );
}
