<<<<<<< HEAD
import { type AtEpoch, HOUR_MS } from '@/cube/shared/lib/clock';
import { nightsFrom } from '@/cube/entities/world';
=======
import { HOUR_MS } from '@/cube/shared/lib/clock';
>>>>>>> origin/main

import type { WakingsAt } from '../../waking';
import { COPY, Place } from '../../words';
import { hourOf } from '../lib/times';
import classes from './nights-ahead.module.scss';

/** How many hours the strips show. */
export const HOURS_AHEAD = 12;
/** More nights than the fastest clock has in those hours. */
const MOST_NIGHTS = 18;

/** A strip for each creature with its nights in the hours from an instant on, and those hours under them all. */
export function NightsAhead({ wakings, epochMs }: WakingsAt) {
  const share = (at: number): number =>
    (100 * (at - epochMs)) / (HOURS_AHEAD * HOUR_MS);
  const span = (from: number, to: number) => ({
    left: `${String(share(from))}%`,
    width: `${String(share(to) - share(from))}%`,
  });
  const hour = new Date(epochMs);
  hour.setMinutes(0, 0, 0);
  const marks = Array.from(
    { length: HOURS_AHEAD },
    (_, nth) => hour.getTime() + (nth + 1) * HOUR_MS,
  ).filter(
    (at) =>
      new Date(at).getHours() % 2 === 0 && share(at) > 3 && share(at) < 97,
  );
  return (
    <>
      <p className={classes['key']}>
        <i className={classes['stirring']} />
        {COPY.stirringKey} <i className={classes['out']} />
        {COPY.outKey}
      </p>
      {wakings.map(({ name, title, pace, room }) => (
        <div key={name} className={classes['row']}>
          <span>
            {title}
            <small>
              <Place {...{ room }} />
            </small>
          </span>
          <div className={classes['track']}>
            {nightsFrom(pace, { epochMs }, MOST_NIGHTS)
              .filter(({ stirsAt }) => share(stirsAt) < 100)
              .flatMap(({ stirsAt, outAt, backAt }) => [
                <i
                  key={stirsAt}
                  className={classes['stirring']}
                  style={span(stirsAt, outAt)}
                />,
                <i
                  key={outAt}
                  className={classes['out']}
                  style={span(outAt, backAt)}
                />,
              ])}
          </div>
        </div>
      ))}
      <div className={classes['row']}>
        <span />
        <div className={classes['hours']}>
          {marks.map((at) => (
            <span
              key={at}
              style={{ left: `${String(share(at))}%` }}
              data-minor={new Date(at).getHours() % 4 !== 0}
            >
              {hourOf(at)}
            </span>
          ))}
        </div>
      </div>
    </>
  );
}
