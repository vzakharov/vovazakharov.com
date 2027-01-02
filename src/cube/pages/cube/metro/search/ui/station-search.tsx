'use client';

import { type KeyboardEvent, useState } from 'react';

import type { Charted } from '@/cube/entities/world';

import { goToStation } from '../../station';
import COPY from '../config/messages/en.json';
import { firstCalled } from '../lib/called';
import classes from './station-search.module.scss';
import { useCalled } from './use-called';

/** Takes whoever types a name, or the start of one, to the station called so. */
export function StationSearch() {
  const [query, setQuery] = useState('');
  const { stations, isAll } = useCalled(query);
  const isAsked = /[a-z]/i.test(query);

  // Not a form, which an Artifact may not submit.
  function goToFirst({ key }: KeyboardEvent): void {
    const station = key === 'Enter' ? firstCalled(query) : null;
    if (station !== null) leaveFor(station);
  }

  function leaveFor({ at }: Charted): void {
    setQuery('');
    goToStation(at);
  }

  return (
    <search className={classes['search']}>
      <input
        type="search"
        aria-label={COPY.find}
        placeholder={COPY.find}
        autoComplete="off"
        enterKeyHint="go"
        onKeyDown={goToFirst}
        spellCheck={false}
        value={query}
        onChange={({ currentTarget }) => {
          setQuery(currentTarget.value);
        }}
      />
      {isAsked && (
        <div className={classes['found']} aria-live="polite">
          {isAll && stations.length === 0 && <p>{COPY.unknown}</p>}
          {stations.map((station) => (
            <button
              key={station.at.join('/')}
              type="button"
              onClick={() => {
                leaveFor(station);
              }}
            >
              {station.name}
            </button>
          ))}
        </div>
      )}
    </search>
  );
}
