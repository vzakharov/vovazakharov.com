import { roomKey, type Signed } from '@/cube/entities/world';

import { type Denials, useAsked } from '../../../sale';

/** Asks the world for a room, and holds what came of it until `forget`. */
export function usePurchase(denials: Denials) {
  const { ask, ...asked } = useAsked(denials);
  return {
    ...asked,
    buy: ({ room, sign: { at, facing, onPost } }: Signed): void => {
      const mount = { at, facing, onPost };
      ask({ do: 'buy', room: roomKey(room), mount });
    },
  };
}
