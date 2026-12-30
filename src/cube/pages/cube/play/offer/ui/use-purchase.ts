import { type InRoomOf, roomKey } from '@/cube/entities/world';

import { type Denials, useAsked } from '../../../sale';

/** Asks the world for a room, and holds what came of it until `forget`. */
export function usePurchase(denials: Denials) {
  const { ask, ...asked } = useAsked(denials);
  return {
    ...asked,
    buy: ({ room }: InRoomOf): void => {
      ask({ do: 'buy', room: roomKey(room) });
    },
  };
}
