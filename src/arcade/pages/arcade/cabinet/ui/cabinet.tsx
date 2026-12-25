'use client';

import { useCallback, useMemo } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';

import type { Visit } from '../../visit';
import { type Look, trimOf } from '../lib/trim';
import classes from './cabinet.module.scss';
import { CoinDoor } from './coin-door';
import { Panel } from './panel';

type CabinetProps = {
  nth: number;
  /** How many cabinets to the right of the middle it stands; undefined once the visit moves it. */
  offset: number | undefined;
  isFront: boolean;
  /** The name of its game; null until that is known. */
  title: string | null;
  isRewired: boolean;
  isFeat: boolean;
  /** Whether somebody is playing it. */
  isPlayed: boolean;
  /** Null until the page is awake. */
  visit: Visit | null;
};

/** One machine of the row, in the paint its number gives it. */
export function Cabinet({
  nth,
  offset,
  isFront,
  title,
  isRewired,
  isFeat,
  isPlayed,
  visit,
}: CabinetProps) {
  const { board, grille, slots, style } = useMemo(
    () => trimOf(String(nth)),
    [nth],
  );
  const stand = useCallback(
    (root: HTMLElement) => visit?.stood(nth, root),
    [nth, visit],
  );
  const place: Look = { ...style, '--offset': offset };
  const name = title ?? 'a game still starting up';
  return (
    <article
      ref={stand}
      className={cx(classes['cabinet'], isFront && classes['front'])}
      data-board={board}
      aria-label={`Machine ${String(nth)}: ${name}`}
      aria-hidden={!isFront}
      inert={!isFront}
      style={place}
    >
      <div className={classes['cast']}>
        <div className={classes['halo']} data-part="halo" data-lit />
        <div className={classes['shadow']} />
        <div className={classes['pool']} data-lit />
      </div>
      <div className={classes['body']}>
        <div className={classes['left']} />
        <div className={classes['right']} />
        <div className={classes['marquee']}>
          <canvas
            data-part="marquee"
            aria-label={`The sign of ${name}`}
            width={320}
            height={56}
          />
        </div>
        <div className={classes['speaker']} data-grille={grille} />
        <div className={classes['bezel']}>
          <div className={classes['reflection']} data-part="reflection" />
          <div className={classes['tube']}>
            <canvas
              data-part="glass"
              width={640}
              height={480}
              tabIndex={isFront ? 0 : -1}
              aria-label={`The glass of ${name}. Arrow keys steer, Space is the button.`}
            />
          </div>
        </div>
        <div className={classes['belly']}>
          <CoinDoor
            {...{ slots }}
            onOpen={() => {
              visit?.lay('insides');
            }}
          />
        </div>
        <Panel onPlay={visit?.play} {...{ isFeat, isPlayed }} />
        <div className={classes['lip']}>
          <span>
            {isRewired ? `No. ${String(nth)}, rewired` : `No. ${String(nth)}`}
          </span>
        </div>
      </div>
    </article>
  );
}
