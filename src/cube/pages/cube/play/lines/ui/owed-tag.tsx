import { Undo2 } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import type { Saying, WithChildren } from '@/kernel/shared/typings';

import { useKeyPress } from '@/cube/shared/lib/key-press';
import { Cubles } from '@/cube/entities/cuble';
import type { Owing } from '@/cube/features/link';
import { world } from '@/cube/widgets/session';

import { backWhere, type Start } from '../../../start';
import { keyed, type TagProps } from '../../prompts';
import classes from './owed-tag.module.scss';

/** The key that goes back, by position. */
const BACK = 'KeyB';

/** How long past its time the tag waits to hear that the tax was taken, in milliseconds. */
const HEARS_WITHIN = 3000;

/** The whole seconds left until the instant `falls`. */
const secondsTo = (falls: number): number =>
  Math.max(0, Math.ceil((falls - performance.now()) / 1000));

/** `secondsTo` the instant the tax falls, as they go by; the tag goes once they have, a waived tax having nothing to follow it. */
function useSecondsTo({ falls, isWaived }: Owing): number {
  const [seconds, setSeconds] = useState(() => secondsTo(falls));
  useEffect(() => {
    const until = falls + (isWaived === true ? 0 : HEARS_WITHIN);
    const timer = setInterval(() => {
      setSeconds(secondsTo(falls));
      if (performance.now() > until) world.taxShown();
    }, 100);
    return () => {
      clearInterval(timer);
    };
  }, [falls, isWaived]);
  return seconds;
}

export type WithWayBack = TagProps & {
  /** Hears where the walk goes on, for a player who has gone back. */
  onBack: (start: Start) => void;
};

type OwedTagProps = WithWayBack & { owed: Owing };

/** What nobody has to pay, struck out, with `says` over it. */
function Waived({ says, children }: Saying & WithChildren) {
  return (
    <span className={classes['waived']}>
      <s>{children}</s>
      <span>{says}</span>
    </span>
  );
}

/**
 * The tag of a tax yet to be taken, with the seconds left until it is, and the
 * way back to where the player was, which has them pay nothing. One that comes
 * too late does nothing: the tag is the paid tax's by then. A waived tax is
 * struck out, and the seconds are the way back's, which is good for as long.
 */
export function OwedTag({ owed, copy, cubles, onBack }: OwedTagProps) {
  const { on, price, back, isWaived } = owed;
  const seconds = useSecondsTo(owed);
  const [isAsking, setIsAsking] = useState(false);
  const goBack = useCallback((): void => {
    if (isAsking) return;
    setIsAsking(true);
    world.ask({ do: 'back' }).then(
      (denied) => {
        if (denied === null) onBack(backWhere(back));
      },
      // Out of reach: it may be tried again.
      () => {
        setIsAsking(false);
      },
    );
  }, [isAsking, back, onBack]);
  useKeyPress(BACK, goBack);
  const countdown = (says: string): ReactNode => (
    <span aria-hidden className={classes['countdown']}>
      {fillSlots(says, { seconds })}
    </span>
  );
  return (
    <div className={classes['owed']}>
      <output>
        {copy.tags[on]}{' '}
        {isWaived === true ? (
          <Waived says={copy.owed.waived}>
            <Cubles sum={price} label={cubles} />
          </Waived>
        ) : (
          <Cubles sum={price} label={cubles} />
        )}
      </output>
      {isWaived !== true && countdown(copy.owed.in)}
      <button type="button" onClick={goBack} disabled={isAsking}>
        <Undo2 aria-hidden />
        <span>{keyed(copy.owed.back)}</span>
        {isWaived === true && countdown(copy.owed.left)}
      </button>
    </div>
  );
}
