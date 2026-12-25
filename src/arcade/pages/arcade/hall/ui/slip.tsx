'use client';

import { useState } from 'react';

import { type Unread, unreadOf } from '../../language';
import type { Placed } from '../../row';
import { loadAnew, type WithVisit } from '../../visit';
import classes from './slip.module.scss';

type SlipProps = Placed & WithVisit & { unread: Unread };

const LOADS = {
  no: 'Load the page anew',
  now: 'Loading…',
  failed: 'Try again',
};

/** A slip taped over the glass of the machine in front, for whoever came by a link it cannot read. */
export function Slip({ unread, standsAt, visit }: SlipProps) {
  const [loading, setLoading] = useState<keyof typeof LOADS>('no');
  const { why, advice, isWorthLoading } = unreadOf(unread);
  const load = (): void => {
    setLoading('now');
    loadAnew(() => {
      setLoading('failed');
    });
  };
  return (
    <div className={classes['slip']} role="alert" data-own>
      <h2>This machine cannot read your link</h2>
      <p>{why}</p>
      <p>
        {loading === 'failed'
          ? 'The site does not answer. Are you online?'
          : advice}
      </p>
      <div className={classes['ways']}>
        {isWorthLoading && (
          <button type="button" disabled={loading === 'now'} onClick={load}>
            {LOADS[loading]}
          </button>
        )}
        <button type="button" onClick={visit?.play}>
          Play No. {standsAt} instead
        </button>
      </div>
    </div>
  );
}
