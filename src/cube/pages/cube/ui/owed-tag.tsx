import { Undo2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { fillSlots } from '@/kernel/shared/i18n';
import { cx } from '@/kernel/shared/lib/class-names';

import { useKeyPress } from '@/cube/shared/lib/key-press';
import { Cubles } from '@/cube/entities/cuble';
import type { Owing } from '@/cube/features/link';
import { world } from '@/cube/widgets/session';

import { backWhere } from '../lib/rising';
import type { Start } from '../lib/start';
import { keyed } from './keyed';
import type { TagProps } from './matches-line';
import classes from './tag.module.scss';

/** The key that goes back, by position. */
const BACK = 'KeyB';

/** How long past its time the tag waits to hear that the tax was taken, in milliseconds. */
const HEARS_WITHIN = 3000;

/** The whole seconds left until the instant `falls`. */
const secondsTo = (falls: number): number =>
  Math.max(0, Math.ceil((falls - performance.now()) / 1000));

/** `secondsTo` the instant `falls`, as they go by. */
function useSecondsTo(falls: number): number {
  const [seconds, setSeconds] = useState(() => secondsTo(falls));
  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds(secondsTo(falls));
      if (performance.now() > falls + HEARS_WITHIN) world.taxShown();
    }, 100);
    return () => {
      clearInterval(timer);
    };
  }, [falls]);
  return seconds;
}

export type WithWayBack = TagProps & {
  /** Hears where the walk goes on, for a player who has gone back. */
  onBack: (start: Start) => void;
};

type OwedTagProps = WithWayBack & { owed: Owing };

/**
 * The tag of a tax yet to be taken, with the seconds left until it is, and the
 * way back to where the player was, which has them pay nothing. One that comes
 * too late does nothing: the tag is the paid tax's by then.
 */
export function OwedTag({ owed, copy, cubles, onBack }: OwedTagProps) {
  const { on, price, falls, back } = owed;
  const seconds = useSecondsTo(falls);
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
  return (
    <div className={cx(classes['tag'], classes['owed'])}>
      <output>
        {copy.tags[on]} <Cubles sum={price} label={cubles} />
      </output>
      <span aria-hidden className={classes['countdown']}>
        {fillSlots(copy.owed.in, { seconds })}
      </span>
      <button type="button" onClick={goBack} disabled={isAsking}>
        <Undo2 aria-hidden />
        <span>{keyed(copy.owed.back)}</span>
      </button>
    </div>
  );
}
