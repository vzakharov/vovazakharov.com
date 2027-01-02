import { useState } from 'react';

import { type Room, roomAt } from '@/cube/entities/world';
import type { Answer } from '@/cube/features/link';

import type { Refusal } from '../../matches';

/** A trip to a room that only the world can name. */
type Trip = {
  ask: () => Promise<Answer>;
  /** Hears which room it is to, the world having the player there by then. */
  arrive: (room: Room, answer: Answer) => void;
  /** Hears that the world will have none of it. */
  refused?: () => void;
};

/**
 * Takes the player on trips, one at a time: `go` asks the world for one, and
 * `why` says why there was none, until `forget`.
 */
export function useTrip() {
  const [why, setWhy] = useState<Refusal | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const go = ({ ask, arrive, refused }: Trip): void => {
    if (isAsking) return;
    setIsAsking(true);
    const answered = async (): Promise<void> => {
      const answer = await ask();
      const { room, denied = 'gone' } = answer;
      if (room !== undefined) {
        arrive(roomAt(room), answer);
        return;
      }
      refused?.();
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
  return {
    why,
    isAsking,
    go,
    forget: (): void => {
      setWhy(null);
    },
  };
}
