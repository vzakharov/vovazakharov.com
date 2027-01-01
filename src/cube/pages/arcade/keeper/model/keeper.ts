import type { WithText } from '@/kernel/shared/typings';

import type { Keeper, OwnScore } from '@/arcade/widgets/machine';

import { ARCADE_KEY } from '@/cube/shared/backend-protocol';
import type { Seats, Told, WithTold, WorldLink } from '@/cube/features/link';
import { type Playing, recordsOf, wireTo } from '@/cube/widgets/arcade-link';

const nothing = (): void => undefined;

/**
 * Has `world` keep the scores of the arcade: everybody sees them, and whoever
 * is signed in may add theirs, once it has let them in.
 */
export function keeperBy(world: WorldLink & WithTold & Seats) {
  const records = recordsOf(world);
  const wire = wireTo(world);
  // Every machine there is the player's own, so nobody is ever sent off one.
  wire.take(ARCADE_KEY, nothing);
  let own: { of: Told; scores: readonly OwnScore[] } | null = null;
  const isIn = (): boolean => world.isSignedIn() && world.told().isCaughtUp;
  return {
    kept: (game: WithText) => records.at(ARCADE_KEY, game),
    isNamed: isIn,
    own: () => {
      const told = world.told();
      if (own?.of !== told) {
        const { player } = told;
        const scores = player === null ? [] : records.heldBy(player);
        own = { of: told, scores };
      }
      return own.scores;
    },
    follow: world.onChange,
    hear: (play: Playing) => {
      if (world.isSignedIn()) wire.tell(play);
    },
    offer: (play: Playing) =>
      isIn() || !world.isSignedIn() ? records.offer(ARCADE_KEY, play) : null,
  } satisfies Keeper;
}
