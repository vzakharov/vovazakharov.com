import { useCallback, useEffect, useEffectEvent, useState } from 'react';

import { worldNow } from '@/cube/shared/lib/world-clock';
import { useEachSecond } from '@/cube/shared/ui';
import { useTold, world } from '@/cube/widgets/session';

import {
  inStall,
  isWokenLink,
  openWoken,
  type Start,
  useTrip,
  useUrl,
  WOKEN,
  writeNowhere,
} from '../../../start';
import { type Due, wakingDue } from '../lib/due';
import type { WakingSaid, WakingTelling } from './waking-line';

/** Opens the page anew where its player has clicked a push that the worker found it open for. */
function usePushClicked(): void {
  useEffect(() => {
    // None outside a secure context, and nobody is pushed to there.
    if (!('serviceWorker' in navigator)) return;
    const { serviceWorker } = navigator;
    const heard = ({ data }: MessageEvent): void => {
      if (data === WOKEN) openWoken();
    };
    serviceWorker.addEventListener('message', heard);
    return () => {
      serviceWorker.removeEventListener('message', heard);
    };
  }, []);
}

/**
 * The `line` there is to say of a creature that came alive out of a drawing of
 * the player's, and the trip it has them make, which `onGone` hears of. A push
 * that was followed takes them on it as soon as the world has welcomed them,
 * which `isAwaited` says may still happen, and they are on their way while
 * `isBringing`; signed out, its link waits for them to sign in.
 */
export function useWaking(onGone: (start: Start) => void, isAwaited: boolean) {
  usePushClicked();
  const { woken, altered, player, isCaughtUp, death } = useTold();
  const due = useEachSecond<Due | null>(
    useCallback(
      () => wakingDue(woken, { world: altered, epochMs: worldNow() }),
      [woken, altered],
    ),
    null,
  );
  const isLinked = useUrl(isWokenLink);
  const { why, isAsking, go, forget } = useTrip();
  /** The one the player has just been taken to. */
  const [met, setMet] = useState<string | null>(null);

  /** Takes the player to `creature`, or, given none, to the one they were last sent a push about. */
  const follow = (creature?: string): void => {
    go({
      ask: async () => world.visit(creature),
      arrive: (room, { creature: found = null }) => {
        setMet(found);
        onGone(inStall(room));
      },
    });
  };

  // A death is seen through before anything else.
  const isHere = player !== null && death === null;
  const isFollowed = isLinked && isHere && isCaughtUp;
  const followed = useEffectEvent((): void => {
    writeNowhere();
    follow();
  });
  useEffect(() => {
    if (isFollowed) followed();
  }, [isFollowed]);

  const said = ((): WakingSaid | null => {
    if (why !== null) return { says: 'refused', why };
    if (met !== null) return { says: 'met', creature: met };
    return due;
  })();
  const line: WakingTelling | null = said && {
    said,
    onClick: () => {
      if (due !== null) follow(due.creature);
    },
    onShown: () => {
      if (why !== null) forget();
      else if (met !== null) setMet(null);
      else if (due !== null) world.wokenTold(due.creature);
    },
  };
  return { line, isBringing: isAsking || (isLinked && (isAwaited || isHere)) };
}
