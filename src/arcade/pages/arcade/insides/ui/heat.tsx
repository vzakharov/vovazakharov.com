'use client';

import { useId } from 'react';

import classes from './insides.module.scss';

type HeatProps = { heat: number; onTurn: (heat: number) => void };

const NAME = 'Heat';

const RANGE = { min: 0.35, max: 2.2, step: 0.05 };

/** How hard an act is. */
export function Heat({ heat, onTurn }: HeatProps) {
  const id = useId();
  return (
    <div className={classes['dials']}>
      <label htmlFor={id}>
        <span>{NAME}</span>
        <input
          {...{ id }}
          aria-label={NAME}
          type="range"
          {...RANGE}
          value={heat}
          onChange={({ target }) => {
            onTurn(Number(target.value));
          }}
        />
        <output>{heat}</output>
      </label>
    </div>
  );
}
