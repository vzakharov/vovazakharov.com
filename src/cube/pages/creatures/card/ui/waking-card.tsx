import Link from 'next/link';

import { fillSlots } from '@/kernel/shared/i18n';

import type { AtEpoch } from '@/cube/shared/lib/clock';

import { hourOf, left, nightsFrom, stateOf } from '../../nights';
import { COPY, Place } from '../../words';
import { ClockFace } from './clock-face';
import { PinnedSheet, type PinnedSheetProps } from './pinned-sheet';
import classes from './waking-card.module.scss';

type WakingCardProps = PinnedSheetProps & AtEpoch;

/** A creature's sheet of paper: what it is, its restroom's clock, how things stand, its drawing, and the way to it. */
export function WakingCard({
  waking,
  pinned,
  drawingOf,
  epochMs,
}: WakingCardProps) {
  const { name, whatItIs, room, pace, href } = waking;
  const [night] = nightsFrom(pace, { epochMs }, 1);
  if (night === undefined) return null;
  const { stirsAt, outAt, backAt } = night;
  const state = stateOf(night, epochMs);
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
    <article id={name} className={classes['card']} data-state={state}>
      <div className={classes['title']}>
        <h2>
          {whatItIs}
          <small>
            <Place {...{ room }} />
          </small>
        </h2>
        <ClockFace {...{ waking, epochMs }} />
      </div>
      <div>
        <div className={classes['now']}>{told.now}</div>
        <div className={classes['next']}>{told.next}</div>
      </div>
      <PinnedSheet {...{ waking, pinned, drawingOf }} />
      <Link {...{ href }}>{COPY.go}</Link>
    </article>
  );
}
