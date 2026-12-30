import { useState } from 'react';

import { roomAt } from '@/cube/entities/world';
import { world } from '@/cube/widgets/session';

import type { Refusal } from '../../../matches';
import { arrivingIn, type Start } from '../../../start';
import { keptCubons } from './use-kept-cubons';

/**
 * The cubon that somebody has taken by `claim`, null where there is none to tell
 * whoever made it of. `follow` takes them to where it is by now, as an address
 * would: the world knows where, and tells nobody else. `why` says what came of
 * it where it cannot, and `told` hears that what there was to say has been said.
 */
export function useTaken(claim: string | null, goOn: (start: Start) => void) {
  const [why, setWhy] = useState<Refusal | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const told = (): void => {
    if (why !== null) setWhy(null);
    else if (claim !== null) keptCubons.tellTaken(claim);
  };
  const follow = (): void => {
    if (isAsking || claim === null) return;
    setIsAsking(true);
    const answered = async (): Promise<void> => {
      const { room, denied = 'gone' } = await world.follow(claim);
      keptCubons.tellTaken(claim);
      if (room === undefined) setWhy(denied);
      else goOn(arrivingIn(roomAt(room)));
    };
    answered()
      .catch(() => {
        setWhy('away');
      })
      .finally(() => {
        setIsAsking(false);
      });
  };
  return { why, told, follow };
}
