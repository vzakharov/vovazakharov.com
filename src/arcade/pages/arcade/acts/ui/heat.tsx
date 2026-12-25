'use client';

import { useId } from 'react';

import { Dials } from '../../parts';

type HeatProps = { setTo: number; onTurn: (heat: number) => void };

const NAME = 'Heat';

const RANGE = { min: 0.35, max: 2.2, step: 0.05 };

/** How hard an act is. */
export function Heat({ setTo, onTurn }: HeatProps) {
  const id = useId();
  return (
    <Dials>
      <label htmlFor={id}>
        <span>{NAME}</span>
        <input
          {...{ id }}
          aria-label={NAME}
          type="range"
          {...RANGE}
          value={setTo}
          onChange={({ target }) => {
            onTurn(Number(target.value));
          }}
        />
        <output>{setTo}</output>
      </label>
    </Dials>
  );
}
