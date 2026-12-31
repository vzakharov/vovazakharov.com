import { useState } from 'react';

import type { Taken } from '@/cube/shared/backend-protocol';
import { roomAt } from '@/cube/entities/world';
import { world } from '@/cube/widgets/session';

import type { Refusal } from '../../../matches';
import { arrivingIn, type Start } from '../../../start';

/**
 * What to say of `taken`, a cubon somebody has taken from the player, null for none.
 * `follow` takes them to where it is by now, as an address would, and `why` says
 * why it could not; `told` hears that whichever of these was up has been read.
 */
export function useTaken(taken: Taken | null, goOn: (start: Start) => void) {
  const [why, setWhy] = useState<Refusal | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const told = (): void => {
    if (why !== null) setWhy(null);
    else if (taken !== null) world.takenTold(taken);
  };
  const follow = (): void => {
    if (isAsking || taken === null) return;
    setIsAsking(true);
    const answered = async (): Promise<void> => {
      const { room, denied = 'gone' } = await world.follow(taken.cubon);
      if (room !== undefined) {
        goOn(arrivingIn(roomAt(room)));
        return;
      }
      world.takenTold(taken);
      setWhy(denied);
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
