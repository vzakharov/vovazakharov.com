'use client';

import { useState } from 'react';

import type { WithChildren } from '@/kernel/shared/typings';

import { JOINTS } from '../../language';
import { Press } from '../../parts';
import classes from './acts.module.scss';

/** How many doors have to be gone through to somewhere. */
export type Deep = { doorsIn: number };

type DoorProps = Deep &
  WithChildren & {
    /** What there is to do in the game behind it. */
    aim: string;
    /** Null where the act cannot do without it. */
    onTakeOut: (() => void) | null;
  };

/** A door of an act, `children` being the board of the game behind it; the first one in stands open to begin with. */
export function Door({ aim, doorsIn, onTakeOut, children }: DoorProps) {
  const isFirst = doorsIn === 1;
  const [isOpen, setIsOpen] = useState(isFirst);
  return (
    <details
      className={classes['behind']}
      open={isOpen}
      onToggle={({ currentTarget }) => {
        setIsOpen(currentTarget.open);
      }}
    >
      <summary>
        <b>{isFirst ? 'Behind the door' : `${String(doorsIn)} doors in`}</b>{' '}
        {aim}
      </summary>
      {isOpen && (
        <>
          {isFirst && (
            <p className={classes['note']}>There is {JOINTS.door}.</p>
          )}
          {children}
          {onTakeOut !== null && (
            <Press onPress={onTakeOut}>Take this door out</Press>
          )}
        </>
      )}
    </details>
  );
}
