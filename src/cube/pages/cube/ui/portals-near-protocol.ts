import type { Reach } from '@/scene/shared/lib/plane';

import type { DoorWall, InRoomOf, Sown } from '@/cube/entities/world';

/** A room to search around, `reach` rooms each way, in the maze of one world. */
export type NearAsked = InRoomOf & Reach & Sown;

/** The portal door found near a room, null for none; or why the search failed. */
export type NearAnswer = InRoomOf &
  ({ wall: DoorWall | null } | { failed: string });
