import { useEffect, useState } from 'react';

import {
  isOfferable,
  keepOn,
  turnOn,
  type Unpushed,
} from '@/cube/features/push';
import { useTold, world } from '@/cube/widgets/session';

import type { WithFree, WithHolding } from '../../reach';
import type { Notice } from './push-card';

/** How long a drawing is seen up on the wall before anything is asked about it, in milliseconds. */
const SEEN_FOR = 2500;

type Around = WithFree &
  WithHolding & {
    /** How many drawings the player has pinned on this page. */
    pins: number;
  };

/**
 * The question whether to push to this browser, put once after each pinning
 * for as long as it is not pushed to; `notice` is null while it is not. One that
 * is pushed to is kept so by each visit.
 */
export function useNotice({ hold, isFree, pins }: Around) {
  const { pushKey, player, isCaughtUp } = useTold();
  /** Whether it is to be put once the player is free to answer. */
  const [isDue, setIsDue] = useState(false);
  const [isUp, setIsUp] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [why, setWhy] = useState<Unpushed | null>(null);

  useEffect(() => {
    if (pushKey === null || player === null || !isCaughtUp) return;
    keepOn(pushKey, world.ask).catch(reportError);
  }, [pushKey, player, isCaughtUp]);

  useEffect(() => {
    if (pins === 0) return;
    const timer = setTimeout(() => {
      isOfferable().then(setIsDue, reportError);
    }, SEEN_FOR);
    return () => {
      clearTimeout(timer);
    };
  }, [pins]);

  if (isDue && isFree && pushKey !== null) {
    setIsDue(false);
    setWhy(null);
    setIsUp(true);
  }

  useEffect(() => {
    if (!isUp) return;
    hold(true);
    // The pointer goes free, so the mouse can reach the answers.
    if (document.pointerLockElement !== null) document.exitPointerLock();
    return () => {
      hold(false);
    };
  }, [isUp, hold]);

  const close = (): void => {
    setIsUp(false);
  };
  const onAgree = (): void => {
    if (pushKey === null) return;
    setIsAsking(true);
    turnOn(pushKey, world.ask)
      .then((refused) => {
        if (refused === null) close();
        else setWhy(refused);
      }, reportError)
      .finally(() => {
        setIsAsking(false);
      });
  };
  const notice: Notice | null = isUp
    ? { isAsking, why, onAgree, onClose: close }
    : null;
  return { notice, close };
}
