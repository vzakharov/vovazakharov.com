'use client';

import { fillSlots } from '@/kernel/shared/i18n';

import { WakingCard } from '../../card';
import { HOURS_AHEAD, NightsAhead, NightsTable, zoneHere } from '../../nights';
import { COPY } from '../../words';
import classes from './creatures-there.module.scss';
import { useNow } from './use-now';
import { useWakings } from './use-wakings';

const MINUTE_MS = 60_000;

/** A page that has nothing to show but `words`. */
const saying = (words: string) => (
  <section>
    <p>{words}</p>
  </section>
);

/** The creatures of the world this page is of, as its server tells of their drawings. */
export function CreaturesThere() {
  const epochMs = useNow();
  const wakings = useWakings();
  if (epochMs === null || wakings === null) return saying(COPY.asking);
  if (wakings === 'unreachable') return saying(COPY.unreachable);
  if (wakings.length === 0) return saying(COPY.none);

  const minute = { epochMs: Math.floor(epochMs / MINUTE_MS) * MINUTE_MS };
  return (
    <>
      <section>
        <div className={classes['sheets']}>
          {wakings.map((waking) => (
            <WakingCard key={waking.name} {...{ waking, epochMs }} />
          ))}
        </div>
      </section>
      <section className={classes['ahead']}>
        <h2 className={classes['heading']}>
          {fillSlots(COPY.ahead, { hours: HOURS_AHEAD })}
        </h2>
        <NightsAhead {...{ wakings }} {...minute} />
      </section>
      <section className={classes['nights']}>
        <h2 className={classes['heading']}>{COPY.nights}</h2>
        <div className={classes['sheets']}>
          {wakings.map((waking) => (
            <NightsTable key={waking.name} {...{ waking }} {...minute} />
          ))}
        </div>
        <p className={classes['foot']}>
          {fillSlots(COPY.zone, { zone: zoneHere() })} {COPY.sound}
        </p>
      </section>
    </>
  );
}
