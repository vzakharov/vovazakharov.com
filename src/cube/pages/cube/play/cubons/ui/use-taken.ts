import type { Taken } from '@/cube/shared/backend-protocol';
import { world } from '@/cube/widgets/session';

import { arrivingIn, type Start, useTrip } from '../../../start';

/**
 * What to say of `taken`, a cubon somebody has taken from the player, null for none.
 * `follow` takes them to where it is by now, as an address would, and `why` says
 * why it could not; `told` hears that whichever of these was up has been read.
 */
export function useTaken(taken: Taken | null, goOn: (start: Start) => void) {
  const { why, go, forget } = useTrip();
  const told = (): void => {
    if (why !== null) forget();
    else if (taken !== null) world.takenTold(taken);
  };
  const follow = (): void => {
    if (taken === null) return;
    go({
      ask: async () => world.follow(taken.cubon),
      arrive: (room) => {
        goOn(arrivingIn(room));
      },
      refused: () => {
        world.takenTold(taken);
      },
    });
  };
  return { why, told, follow };
}
