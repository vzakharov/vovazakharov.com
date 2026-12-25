'use client';

import { type CSSProperties, useCallback, useMemo } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';

import type { Visit } from '../../visit';
import { trimOf } from '../lib/trim';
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
  const place = { ...style, '--offset': offset } as CSSProperties;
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
        <canvas
          className={classes['halo']}
          data-part="halo"
          data-lit
          width={28}
          height={23}
        />
        <div className={classes['shadow']} />
        <div className={classes['pool']} data-lit />
      </div>
      <div className={classes['body']}>
        <div className={classes['left']} />
        <div className={classes['right']} />
        <div className={classes['marquee']}>
          <canvas data-part="marquee" width={320} height={56} />
        </div>
        <div className={classes['speaker']} data-grille={grille} />
        <div className={classes['bezel']}>
          <canvas
            className={classes['reflection']}
            data-part="reflection"
            width={24}
            height={18}
          />
          <div className={classes['tube']}>
            <canvas
              data-part="glass"
              width={640}
              height={480}
              tabIndex={isFront ? 0 : -1}
              role="img"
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
        <Panel onPlay={visit?.play} {...{ isFeat }} />
        <div className={classes['lip']}>
          <span>
            {isRewired ? `No. ${String(nth)}, rewired` : `No. ${String(nth)}`}
          </span>
        </div>
      </div>
    </article>
  );
}
