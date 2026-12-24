'use client';

import { useRef } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';
import { pick } from '@/kernel/shared/lib/collections';

import type COPY from '../config/messages/en.json';
import { filled } from '../lib/worded';
import classes from './hide-and-seek.module.scss';
import { Over } from './over';
import { Playback } from './playback';
import { SettingsPanel } from './settings-panel';
import { Sight } from './sight';
import { StartCard } from './start-card';
import { useGame } from './use-game';

/** The map, and over it what there is to say and to press; the settings are beside it, or over it on a narrow page. */
export function HideAndSeekGame(copy: typeof COPY) {
  const mapRef = useRef<HTMLCanvasElement>(null);
  const played = useGame(mapRef);
  const { told, settings, switches, isStarted, panel } = played;
  const { togglePanel, strike, toggleRunning, start } = played;
  const playing = told?.playing ?? null;
  const isPlayed = isStarted && playing === null;
  const isOpen = panel !== 'shut';
  const isOver = isPlayed && told?.isCaught === true;

  const strikes = (): string => {
    if (told === null) return copy.hands.none;
    const { burns, matchesLeft } = told;
    if (burns > 0) return filled(copy.hands.burns, { count: Math.ceil(burns) });
    return matchesLeft === 0
      ? copy.hands.none
      : filled(copy.hands.strike, { count: matchesLeft });
  };

  return (
    <div className={cx(classes['page'], panel === 'beside' && classes['wide'])}>
      <main className={classes['stage']}>
        <canvas
          ref={mapRef}
          className={classes['map']}
          tabIndex={-1}
          aria-label={copy.map}
        />
        {told !== null && (isStarted || playing !== null) && (
          <Sight {...{ told }} copy={copy.sight} />
        )}
        {!isOpen && (
          <button
            type="button"
            className={cx(classes['button'], classes['opens'])}
            onClick={togglePanel}
          >
            {copy.settings}
          </button>
        )}
        {isPlayed && told?.isGoing === false && (
          <p className={classes['coming']}>{copy.coming}</p>
        )}
        {isPlayed && !isOver && (
          <div className={classes['hands']}>
            <button
              type="button"
              className={classes['button']}
              disabled={told === null || told.burns > 0 || told.matchesLeft < 1}
              onClick={strike}
            >
              {strikes()}
            </button>
            <button
              type="button"
              className={classes['button']}
              aria-pressed={switches.isRunning}
              onClick={toggleRunning}
            >
              {copy.hands.run}
            </button>
          </div>
        )}
        {playing !== null && (
          <Playback {...{ playing, played }} copy={copy.playback} />
        )}
        {isOver && (
          <Over {...{ played }} {...pick(told, 'lastedFor')} copy={copy.over} />
        )}
        {!isStarted && playing === null && (
          <StartCard {...{ copy }} isSafe={settings.isOwned} onStart={start} />
        )}
      </main>
      {isOpen && (
        <SettingsPanel {...{ played, copy }} isCovering={panel === 'over'} />
      )}
    </div>
  );
}
