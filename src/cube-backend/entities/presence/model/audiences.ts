import type { Audience } from '@/cube/shared/backend-protocol';

type Talker = Audience & { tell: (audience: Audience) => void };

/**
 * Tells each page whether anybody hears its player, `isHeard` by the player's
 * id, as that changes.
 */
export function audiences(isHeard: (id: string) => boolean) {
  const talkers = new Map<string, Talker>();
  return {
    join: (id: string, tell: Talker['tell']): void => {
      talkers.set(id, { isHeard: false, tell });
    },
    /** Looks again at who hears `ids`, once somebody has come, gone or changed whom they hear. */
    settle: (ids: Iterable<string>): void => {
      for (const id of ids) {
        const talker = talkers.get(id);
        const now = isHeard(id);
        if (talker === undefined || talker.isHeard === now) continue;
        talker.isHeard = now;
        talker.tell({ isHeard: now });
      }
    },
    leave: (id: string): void => {
      talkers.delete(id);
    },
  };
}
