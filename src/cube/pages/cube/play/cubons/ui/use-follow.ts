import { useState } from 'react';

import { roomAt } from '@/cube/entities/world';
import { world } from '@/cube/widgets/session';

import type { Refusal } from '../../../matches';
import { arrivingIn, type Start } from '../../../start';

/**
 * Takes whoever made a claim to where its cubon is by now, as an address would:
 * the world knows where, and tells nobody else. `why` says what came of it
 * where it cannot.
 */
export function useFollow(goOn: (start: Start) => void) {
  const [why, setWhy] = useState<Refusal | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  const follow = (claim: string, onAnswer: () => void): void => {
    if (isAsking) return;
    setIsAsking(true);
    const answered = async (): Promise<void> => {
      const { room, denied = 'gone' } = await world.follow(claim);
      onAnswer();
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
  return {
    follow,
    why,
    told: (): void => {
      setWhy(null);
    },
  };
}
