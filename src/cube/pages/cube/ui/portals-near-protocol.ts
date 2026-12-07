import type { Reach } from '@/scene/shared/lib/plane';

import type { DoorWall, InRoomOf } from '@/cube/entities/world';

/** A room to search around, `reach` rooms each way, in the world planted from `seed`. */
export type NearAsked = InRoomOf & Reach & { seed: string };

/** The portal door found near a room, null for none; or why the search failed. */
export type NearAnswer = InRoomOf &
  ({ wall: DoorWall | null } | { failed: string });
