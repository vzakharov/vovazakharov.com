import { useState } from 'react';

import { roomAt } from '@/cube/entities/world';
import { world } from '@/cube/widgets/session';

import type { Refusal } from '../../../matches';
import { arrivingIn, type Start } from '../../../start';

/**
 * What there is to tell the player of the `cubon` of that ID that somebody has
 * taken from them, null where there is none. `follow` takes them to where it is
 * by now, as an address would: the world knows where, and tells nobody else.
 * `why` says what came of it where it cannot, and `told` hears that what there
 * was to say has been said.
 */
export function useTaken(cubon: string | null, goOn: (start: Start) => void) {
  const [why, setWhy] = useState<Refusal | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const told = (): void => {
    if (why !== null) setWhy(null);
    else if (cubon !== null) world.takenTold(cubon);
  };
  const follow = (): void => {
    if (isAsking || cubon === null) return;
    setIsAsking(true);
    const answered = async (): Promise<void> => {
      const { room, denied = 'gone' } = await world.follow(cubon);
      if (room !== undefined) {
        goOn(arrivingIn(roomAt(room)));
        return;
      }
      world.takenTold(cubon);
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
