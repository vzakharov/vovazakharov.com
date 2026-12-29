'use client';

import { useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';

import { worldDrawings } from '@/cube/features/paper';

import { WakingCard } from '../../card';
import { HOURS_AHEAD, NightsAhead, NightsTable, zoneHere } from '../../nights';
import type { WithWakings } from '../../waking';
import { COPY } from '../../words';
import classes from './creatures-there.module.scss';
import { useHanging } from './use-hanging';
import { useNow } from './use-now';

const MINUTE_MS = 60_000;

/** A page that has nothing to show but `words`. */
const saying = (words: string) => (
  <section>
    <p>{words}</p>
  </section>
);

/** The creatures of `wakings` whose very drawing hangs in the world and is not hidden: the others are not there. */
export function CreaturesThere({ wakings }: WithWakings) {
  const epochMs = useNow();
  const hanging = useHanging();
  const [broken, setBroken] = useState<Error | null>(null);
  const [drawingOf] = useState(() => worldDrawings({ onError: setBroken }));
  if (broken !== null) throw broken;

  if (epochMs === null || hanging === null) return saying(COPY.asking);
  if (hanging === 'unreachable') return saying(COPY.unreachable);
  const there = wakings.flatMap((waking) => {
    const pinned = hanging.get(waking.restroom);
    const isThere =
      pinned?.pinnedAt === waking.pinnedAt && pinned.fate === undefined;
    return isThere ? [{ waking, pinned }] : [];
  });
  if (there.length === 0) return saying(COPY.none);

  const minute = { epochMs: Math.floor(epochMs / MINUTE_MS) * MINUTE_MS };
  return (
    <>
      <section>
        <div className={classes['sheets']}>
          {there.map(({ waking, pinned }) => (
            <WakingCard
              key={waking.name}
              {...{ waking, pinned, drawingOf, epochMs }}
            />
          ))}
        </div>
      </section>
      <section className={classes['ahead']}>
        <h2 className={classes['heading']}>
          {fillSlots(COPY.ahead, { hours: HOURS_AHEAD })}
        </h2>
        <NightsAhead wakings={there.map(({ waking }) => waking)} {...minute} />
      </section>
      <section className={classes['nights']}>
        <h2 className={classes['heading']}>{COPY.nights}</h2>
        <div className={classes['sheets']}>
          {there.map(({ waking }) => (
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
