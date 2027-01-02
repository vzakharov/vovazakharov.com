import Link from 'next/link';
import { useEffect, useRef } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';

<<<<<<< HEAD
import { nightAt, wakingAt } from '@/cube/entities/world';

import { useMeeting } from '../../meeting';
import { hourOf, left } from '../../nights';
=======
import { creatureLink } from '@/cube/features/creatures';

import { hourOf, left, nightsFrom, stateOf } from '../../nights';
>>>>>>> origin/main
import type { WakingAt } from '../../waking';
import { COPY, Place } from '../../words';
import { ClockFace } from './clock-face';
import { PinnedSheet } from './pinned-sheet';
import { useStrayed } from './use-strayed';
import classes from './waking-card.module.scss';

/** A creature's card: who it is, its drawing, how things stand with it at an instant, and the way to it. */
export function WakingCard({ waking, epochMs }: WakingAt) {
  const { name, title, byline, lede, room, pace } = waking;
  const cardRef = useRef<HTMLElement>(null);
  // The browser looks for what the URL names before there is any card.
  useEffect(() => {
    if (globalThis.location.hash === `#${name}`)
      cardRef.current?.scrollIntoView();
  }, [name]);
<<<<<<< HEAD
  const meeting = useMeeting(waking);
  const night = nightAt(pace, { epochMs });
=======
  const strayed = useStrayed(waking);
  const [night] = nightsFrom(pace, { epochMs }, 1);
  if (night === undefined) return null;
>>>>>>> origin/main
  const { stirsAt, outAt, backAt } = night;
  const state = wakingAt(night, epochMs);
  const back = hourOf(backAt);
  const ahead = { left: left(outAt - epochMs) };
  const told = {
    out: {
      now: COPY.now.out,
      next: fillSlots(COPY.next.out, { back, left: left(backAt - epochMs) }),
    },
    stirring: {
      now: fillSlots(COPY.now.stirring, ahead),
      next: fillSlots(COPY.next.stirring, { back }),
    },
    asleep: {
      now: fillSlots(COPY.now.asleep, ahead),
      next: fillSlots(COPY.next.asleep, {
        stirs: hourOf(stirsAt),
        out: hourOf(outAt),
        back,
      }),
    },
  }[state];
  return (
    <article
      ref={cardRef}
      id={name}
      className={classes['card']}
      data-state={state}
    >
      <header>
        <h2>{title}</h2>
        <p className={classes['byline']}>{byline}</p>
      </header>
      <PinnedSheet {...{ waking }} />
      <p className={classes['lede']}>{lede}</p>
      <div className={classes['home']}>
        <div className={classes['place']}>
          <Place {...{ room }} />
          <ClockFace {...{ waking, epochMs }} />
        </div>
        <div className={classes['now']}>{told.now}</div>
        <div className={classes['next']}>{told.next}</div>
        {strayed && (
          <div className={classes['next']}>
            {fillSlots(COPY.strayed, { place: <Place room={strayed} /> })}
          </div>
        )}
        <Link href={creatureLink(waking)} target="_blank">
          {COPY.go[strayed === null ? 'sheet' : 'there']}
        </Link>
      </div>
    </article>
  );
}
