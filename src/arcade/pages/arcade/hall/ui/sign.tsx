'use client';

import { useId, useState } from 'react';

import { nthFrom } from '../../language';
import type { Placed } from '../../row';
import type { WithVisit } from '../../visit';
import classes from './sign.module.scss';

type SignProps = Placed & WithVisit;

const NAMES = {
  row: 'The row',
  back: 'Walk back one machine',
  on: 'Walk on one machine',
  nth: 'The number of the machine in front. Type another to go there.',
};

/** The sign that hangs over the machine in front: its number, which can be typed over, and the ways on. */
export function Sign({ standsAt, visit }: SignProps) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  const go = (): void => {
    const nth = nthFrom(typed ?? '');
    if (nth !== null && nth !== standsAt) visit?.goTo(nth);
    setTyped(null);
  };
  return (
    <nav className={classes['sign']} aria-label={NAMES.row}>
      <button
        type="button"
        aria-label={NAMES.back}
        disabled={standsAt === 1}
        onClick={() => visit?.goTo(standsAt - 1)}
      >
        <svg viewBox="0 0 20 20" aria-hidden>
          <path d="M13 3L5 10l8 7" />
        </svg>
      </button>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          go();
        }}
      >
        <label htmlFor={id}>
          <span>No.</span>
          <input
            {...{ id }}
            aria-label={NAMES.nth}
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="go"
            maxLength={9}
            size={Math.max(2, String(typed ?? standsAt).length)}
            value={typed ?? String(standsAt)}
            onFocus={(event) => {
              event.target.select();
            }}
            onChange={(event) => {
              setTyped(event.target.value.replaceAll(/\D/g, ''));
            }}
            onBlur={go}
          />
        </label>
      </form>
      <button
        type="button"
        aria-label={NAMES.on}
        onClick={() => visit?.goTo(standsAt + 1)}
      >
        <svg viewBox="0 0 20 20" aria-hidden>
          <path d="M7 3l8 7l-8 7" />
        </svg>
      </button>
    </nav>
  );
}
