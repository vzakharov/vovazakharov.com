'use client';

import {
  type ReactNode,
  use,
  useCallback,
  useState,
  useSyncExternalStore,
} from 'react';

import { KeeperContext, type OwnScore } from '@/arcade/widgets/machine';

import { Cabinet, type Look } from '../../../cabinet';
import { Insides } from '../../../insides';
import {
  sightStore,
  STEP,
  strangenessAt,
  type Visit,
  visitTo,
} from '../../../visit';
import { Tickets } from '../../tickets';
import { Dock } from './dock';
import { Doorway } from './doorway';
import classes from './hall.module.scss';
import { Sign } from './sign';
import { Slip } from './slip';

/** How many machines stand to each side of the one in front. */
const EACH_SIDE = 2;

/** The light of a machine that is still starting up. */
const UNLIT = [90, 90, 130];

/** What there is to see of scores where nobody keeps any, and before the page is awake. */
const NO_SCORES: readonly OwnScore[] = [];
const noScores = () => NO_SCORES;
const nothing = (): void => undefined;
const neverTold = () => nothing;

export type WithCorner = {
  /** What hangs in the corner of the hall, for whoever put the page together. */
  corner?: ReactNode;
};

type HallProps = WithCorner & {
  /** The address of the picture the carpet repeats. */
  carpet: string;
};

/** The hall, with the part of the row that can be seen from where somebody stands. */
export function Hall({ carpet, corner }: HallProps) {
  const keeper = use(KeeperContext);
  const [sights] = useState(sightStore);
  const [visit, setVisit] = useState<Visit | null>(null);
  const sight = useSyncExternalStore(sights.subscribe, sights.now, sights.now);
  const scores = useSyncExternalStore(
    keeper?.follow ?? neverTold,
    keeper?.own ?? noScores,
    noScores,
  );
  const enter = useCallback(
    (hall: HTMLDivElement | null) => {
      if (hall === null) return;
      const entered = visitTo(hall, sights, keeper);
      setVisit(entered);
      return () => {
        entered.dispose();
        setVisit(null);
      };
    },
    [sights, keeper],
  );
  const { standsAt, nearest, game, playing, beside, isDark, games } = sight;
  const { isRewired, unread } = sight;
  const standing = Array.from(
    { length: EACH_SIDE * 2 + 1 },
    (_, at) => nearest - EACH_SIDE + at,
  ).filter((nth) => nth > 0);
  const played = games.find(({ text }) => text === game?.text);
  const look: Look = {
    '--step': `calc(var(--w) * ${String(STEP)})`,
    '--carpet-lit': carpet,
    '--glow': (game?.look.glow ?? UNLIT).join(' '),
    '--far': strangenessAt(standsAt).toFixed(3),
  };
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
                offset={visit === null ? nth - nearest : undefined}
                isFront={nth === standsAt}
                title={nth === standsAt ? (game?.words.title ?? null) : null}
                isRewired={nth === standsAt && isRewired}
                isFeat={nth === standsAt && played?.isFeat === true}
                isPlayed={nth === standsAt && playing === 'you'}
              />
            ))}
          </div>
        </div>
        <div className={classes['haze']} />
      </div>
      <div className={classes['lights']} data-out={isDark || undefined} />
      {playing !== 'you' && <Sign {...{ standsAt, visit }} />}
      <div className={classes['corner']} data-own>
        {corner}
      </div>
      {unread !== null && beside === 'nothing' && (
        <Slip {...{ unread, standsAt, visit }} />
      )}
      {beside === 'insides' && playing !== 'you' && (
        <Insides seen={sight} {...{ visit }} />
      )}
      {beside === 'tickets' && playing !== 'you' && (
        <Tickets {...{ games, scores, visit }} />
      )}
      <Dock
        seen={sight}
        {...{ visit }}
        hasTickets={games.length + scores.length > 0}
      />
    </div>
  );
}
