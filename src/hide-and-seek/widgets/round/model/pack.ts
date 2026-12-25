/** The revenants a round begins with. */
import type { Location } from '@/cube/shared/backend-protocol';
import { isRoom, type Room, roomKey } from '@/cube/entities/world';

import type { Life } from '@/cube-backend/features/beings';

/**
 * How a round is played: with how many revenants, whether all but one of them
 * hide, whether those keep off each other's ways, whether nobody comes into
 * the room it begins in, and with how many matches.
 */
export type Rules = {
  pack: number;
  isHiding: boolean;
  isApart: boolean;
  isOwned: boolean;
  matchbox: number;
};

/** How far off the revenants start, in rooms either way. */
const STARTS = { least: 3, most: 7 } as const;

/** A `pack` that hunts already, each of it somewhere about `home`, by `chance`. Where they hide, all are after one player; else each is after one of its own. */
export function packAbout(
  home: Room,
  quarry: Location,
  { pack, isHiding }: Rules,
  chance: () => number,
  now: number,
): Life[] {
  const off = (): bigint => {
    const span = 2 * STARTS.most + 1;
    return BigInt(Math.floor(chance() * span) - STARTS.most);
  };
  const lives: Life[] = [];
  while (lives.length < pack) {
    const [east, south] = [off(), off()];
    const isNear =
      Math.max(Math.abs(Number(east)), Math.abs(Number(south))) < STARTS.least;
    const room = { ...home, x: home.x + east, y: home.y + south };
    if (isNear || !isRoom(room.n, room.x, room.y)) continue;
    const id = `revenant-${lives.length}`;
    const key = roomKey(room);
    lives.push({
      id,
      by: isHiding ? 'player' : id,
      home: { room: key, beat: 0 },
      being: { state: 'hunting', since: now },
      plan: {
        course: {
          room: key,
          starts: now,
          yaw: 0,
          faces: null,
          marks: [{ t: 0, east: 0.5, south: 0.5 }],
        },
        next: { do: 'look' },
      },
      heading: 0,
      legs: 0,
      quarry,
      stirred: 0,
      aimed: null,
      refuge: false,
      burns: 0,
      hides: false,
      rests: 0,
      behind: null,
    });
  }
  return lives;
}
