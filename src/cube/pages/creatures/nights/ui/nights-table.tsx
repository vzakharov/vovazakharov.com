import { Fragment } from 'react';

import { nightsFrom } from '@/cube/entities/world';

import type { WakingAt } from '../../waking';
import { COPY, Place } from '../../words';
import { dayOf, hourOf } from '../lib/times';
import classes from './nights-table.module.scss';

const NIGHTS = 8;

/** The nights of a creature from an instant on, under the days they fall on. */
export function NightsTable({ waking, epochMs }: WakingAt) {
  const { title, pace, room } = waking;
  const days = Map.groupBy(
    nightsFrom(pace, { epochMs }, NIGHTS),
    ({ stirsAt }) => dayOf(stirsAt),
  );
  return (
    <table className={classes['table']}>
      <caption>
        {title}
        <small>
          <Place {...{ room }} />
        </small>
      </caption>
      <thead>
        <tr>
          <th scope="col">{COPY.stirs}</th>
          <th scope="col">{COPY.out}</th>
          <th scope="col">{COPY.back}</th>
        </tr>
      </thead>
      <tbody>
        {[...days].map(([day, nights]) => (
          <Fragment key={day}>
            <tr>
              <th scope="rowgroup" colSpan={3}>
                {day}
              </th>
            </tr>
            {nights.map(({ stirsAt, outAt, backAt }) => (
              <tr key={outAt}>
                <td>{hourOf(stirsAt)}</td>
                <td>{hourOf(outAt)}</td>
                <td>{hourOf(backAt)}</td>
              </tr>
            ))}
          </Fragment>
        ))}
      </tbody>
    </table>
  );
}
