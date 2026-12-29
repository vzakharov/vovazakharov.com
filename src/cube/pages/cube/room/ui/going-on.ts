import type { Clock } from '@/nature/shared/lib/seen';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { InWorld } from '@/cube/entities/ledger';
import {
  type InRoomOf,
  type Quad,
  type Room,
  roomKey,
} from '@/cube/entities/world';
import { cctvQuads, clockHandQuads } from '@/cube/features/decor';
import {
  happening,
  type NearPortals,
  type RoomSound,
} from '@/cube/features/happenings';

import { creaturesOut } from '../../creatures';
import type { Mesh } from './cube-mesh';

/** A sound a room in view is making, and the room, in whose frame it is. */
export type Heard = RoomSound & InRoomOf;

/**
 * What bears on the rooms' goings-on besides the instant: the portals
 * `portalNear` has found near them, the `world` as players have altered it, and
 * the room whose phone is `offHook`, in the viewer's hand.
 */
export type Bearing = NearPortals & InWorld & { offHook: Room | null };

/** An instant, by the epoch and on the shared clock. */
export type Moment = AtEpoch & { clock: Clock };

/** What turns by itself on the walls and ceilings of `mesh`'s rooms, as an instant has it: the cameras, and the hands of the restrooms' clocks. */
export const turningIn = (
  { cctvs, clocks }: Mesh,
  { epochMs }: AtEpoch,
): Quad[] => [
  ...cctvs.flatMap((cctv) => cctvQuads(cctv, epochMs / 1000)),
  ...clocks.flatMap((clock) => clockHandQuads(clock, { epochMs })),
];

/**
 * What goes on by itself in `mesh`'s rooms at a moment, the creatures out in its
 * restrooms included: the quads of that moment, each in its room's frame, and the sounds.
 */
export function goingOn(
  mesh: Mesh,
  { clock, epochMs }: Moment,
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
      world,
      held !== null && roomKey(room) === held,
    );
    quads.push(...now.quads);
    for (const sound of now.sounds) heard.push({ ...sound, room });
  }
  for (const telling of mesh.clocks) {
    const { room } = telling;
    const [inside, spot] = [mesh.settingOf(room), mesh.pinIn(room)];
    if (inside === null || spot === null) continue;
    const out = creaturesOut(
      { setting: inside, clock: telling, spot },
      { world, epochMs },
    );
    quads.push(...out.quads);
    for (const sound of out.sounds) heard.push({ ...sound, room });
  }
  quads.push(...turningIn(mesh, { epochMs }));
  return { quads, heard };
}
