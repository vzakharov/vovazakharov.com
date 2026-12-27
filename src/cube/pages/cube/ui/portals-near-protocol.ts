import type { Reach } from '@/scene/shared/lib/plane';

import type { DoorWall, InRoomOf, Sown } from '@/cube/entities/world';

/** In the maze of one world: a room to search around, `reach` rooms each way, or null to be told its `portalLaw`. */
export type NearAsked = Sown & ((InRoomOf & Reach) | { room: null });

/** The portal door found near a room, null for none; the law asked for; or why neither could be told. */
export type NearAnswer =
  | (InRoomOf & { wall: DoorWall | null })
  | { law: string }
  | { failed: string };
