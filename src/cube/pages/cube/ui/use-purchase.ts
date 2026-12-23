import { useState } from 'react';

import type { Denial } from '@/cube/shared/backend-protocol';
import { roomKey, type Signed } from '@/cube/entities/world';

import type COPY from '../config/messages/en.json';
import { world } from './use-world';

export type Purchase = {
  /** Whether the world has yet to answer. */
  asking: boolean;
  /** Why the room was not bought, in words; null when nothing says no. */
  refusal: string | null;
};

const NONE: Purchase = { asking: false, refusal: null };

/** Asks the world for a room, and holds what came of it until `forget`. */
export function usePurchase(
  denials: (typeof COPY)['denials'] & Record<Denial, string>,
) {
  const [purchase, setPurchase] = useState(NONE);
  const settle = (refusal: string | null): void => {
    setPurchase({ asking: false, refusal });
  };
  return {
    ...purchase,
    buy: ({ room, sign: { at, facing, onPost } }: Signed): void => {
      setPurchase({ asking: true, refusal: null });
      const mount = { at, facing, onPost };
      world.ask({ do: 'buy', room: roomKey(room), mount }).then(
        (denied) => {
          settle(denied === null ? null : denials[denied]);
        },
        () => {
          settle(denials.away);
        },
      );
    },
    forget: (): void => {
      setPurchase(NONE);
    },
  };
}
