'use client';

import { useId } from 'react';

import type { WithText } from '@/kernel/shared/typings';

import { readSentence, spell } from '@/arcade/entities/game';

import classes from './insides.module.scss';

type DialsProps = WithText & { onSay: (text: string) => void };

const NAMES = { dice: 'Dice number', heat: 'Heat' };

const HEAT = { min: 0.35, max: 2.2, step: 0.05 };

type TurnChange = { number?: string; heat?: number };

/** What the words leave open: the number everything else is thrown from, and how hard it is. */
export function Dials({ text, onSay }: DialsProps) {
  const id = useId();
  const { said, number, heat } = readSentence(text);
  const turn = (change: TurnChange): void => {
    onSay(spell(said, { number, heat, ...change }));
  };
  return (
    <div className={classes['dials']}>
      <label htmlFor={`${id}dice`}>
        <span>{NAMES.dice}</span>
        <input
          id={`${id}dice`}
          aria-label={NAMES.dice}
          key={number}
          inputMode="numeric"
          autoComplete="off"
          maxLength={12}
          defaultValue={number}
          onBlur={({ target }) => {
            const digits = target.value.replaceAll(/\D/g, '');
            if (digits !== '' && digits !== number) turn({ number: digits });
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
        />
      </label>
      <button
        type="button"
        className={classes['act']}
        onClick={() => {
          turn({ number: String(Number(number) + 1) });
        }}
      >
        Same words, other dice
      </button>
      <label htmlFor={`${id}heat`}>
        <span>{NAMES.heat}</span>
        <input
          id={`${id}heat`}
          aria-label={NAMES.heat}
          type="range"
          {...HEAT}
          value={heat}
          onChange={({ target }) => {
            turn({ heat: Number(target.value) });
          }}
        />
        <output>{heat}</output>
      </label>
    </div>
  );
}
