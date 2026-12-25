import type { Clock } from '@/nature/shared/lib/seen';

import type { Altered } from '@/cube/entities/ledger';
import {
  type InRoomOf,
  type Quad,
  type Room,
  roomKey,
} from '@/cube/entities/world';
import { cctvQuads } from '@/cube/features/decor';
import {
  happening,
  type NearPortals,
  type RoomSound,
} from '@/cube/features/happenings';

import type { Mesh } from './cube-mesh';

/** A sound a room in view is making, and the room, in whose frame it is. */
export type Heard = RoomSound & InRoomOf;

/**
 * What bears on the rooms' goings-on besides the instant: the portals
 * `portalNear` has found near them, the `world` as players have altered it, and
 * the room whose phone is `offHook`, in the viewer's hand.
 */
export type Bearing = NearPortals & {
  world: Altered;
  offHook: Room | null;
};

/** The cameras hung in `mesh`'s rooms as they are turned `seconds` past the epoch. */
export const cctvQuadsIn = ({ cctvs }: Mesh, seconds: number): Quad[] =>
  cctvs.flatMap((cctv) => cctvQuads(cctv, seconds));

/**
 * What goes on by itself in `mesh`'s rooms at `clock`: the quads of that
 * instant, each in its room's frame, and the sounds.
 */
export function goingOn(
  mesh: Mesh,
  clock: Clock,
  { portalNear, world, offHook }: Bearing,
): { quads: Quad[]; heard: Heard[] } {
  const held = offHook === null ? null : roomKey(offHook);
  const quads: Quad[] = [];
  const heard: Heard[] = [];
  for (const setting of mesh.settings) {
    const { room } = setting;
    const now = happening(
      setting,
      room.n,
      clock,
      portalNear,
      world.mannequins,
      held !== null && roomKey(room) === held,
    );
    quads.push(...now.quads);
    for (const sound of now.sounds) heard.push({ ...sound, room });
  }
  quads.push(...cctvQuadsIn(mesh, clock.hour * 3600 + clock.seconds));
  return { quads, heard };
}
