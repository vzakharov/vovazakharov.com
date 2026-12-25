'use client';

import {
  type CSSProperties,
  useCallback,
  useState,
  useSyncExternalStore,
} from 'react';

import { Cabinet } from '../../cabinet';
import { Insides } from '../../insides';
import { sightStore, STEP, type Visit, visitTo } from '../../visit';
import { Dock } from './dock';
import { Doorway } from './doorway';
import classes from './hall.module.scss';
import { Sign } from './sign';
import { Tickets } from './tickets';

/** How many machines stand to each side of the one in front. */
const BESIDE = 2;

type HallProps = {
  /** The address of the picture the carpet repeats. */
  carpet: string;
};

/** The hall, with the part of the row that can be seen from where somebody stands. */
export function Hall({ carpet }: HallProps) {
  const [sights] = useState(sightStore);
  const [visit, setVisit] = useState<Visit | null>(null);
  const sight = useSyncExternalStore(sights.subscribe, sights.now, sights.now);
  const enter = useCallback(
    (hall: HTMLDivElement | null) => {
      if (hall === null) return;
      const entered = visitTo(hall, sights);
      setVisit(entered);
      return () => {
        entered.dispose();
        setVisit(null);
      };
    },
    [sights],
  );
  const { front, passing, held, playing, beside, isDark, games } = sight;
  const standing = Array.from(
    { length: BESIDE * 2 + 1 },
    (_, at) => passing - BESIDE + at,
  ).filter((nth) => nth > 0);
  const played = games.find(({ text }) => text === held?.text);
  const look = {
    '--step': `calc(var(--w) * ${String(STEP)})`,
    '--carpet-lit': carpet,
    '--glow': (held?.look.glow ?? [90, 90, 130]).join(' '),
  } as CSSProperties;
  return (
    <div
      ref={enter}
      className={classes['hall']}
      data-view={playing === 'you' ? 'play' : beside}
      style={look}
    >
      <div className={classes['scene']}>
        <div className={classes['world']}>
          <div className={classes['ground']}>
            <div className={classes['backdrop']} data-slides>
              <div className={classes['wall']} />
              <div className={classes['floor']} />
              <Doorway />
            </div>
            {standing.map((nth) => (
              <Cabinet
                key={nth}
                {...{ nth, visit }}
                offset={visit === null ? nth - passing : undefined}
                isFront={nth === front}
                title={nth === front ? (held?.words.title ?? null) : null}
                isRewired={nth === front && sight.isRewired}
                isFeat={nth === front && played?.isFeat === true}
              />
            ))}
          </div>
        </div>
      </div>
      <div className={classes['haze']} />
      <div className={classes['lights']} data-out={isDark || undefined} />
      {playing !== 'you' && <Sign {...{ front, visit }} />}
      {beside === 'insides' && playing !== 'you' && (
        <Insides {...{ sight, visit }} />
      )}
      {beside === 'tickets' && playing !== 'you' && (
        <Tickets {...{ games, visit }} />
      )}
      <Dock {...{ sight, visit }} />
    </div>
  );
}
