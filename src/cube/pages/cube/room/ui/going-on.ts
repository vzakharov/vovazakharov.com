import { pick } from '@/kernel/shared/lib/collections';

import type { Clock } from '@/nature/shared/lib/seen';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { InWorld } from '@/cube/entities/ledger';
import { type Quad, type Room, roomKey } from '@/cube/entities/world';
import { cctvQuads, clockHandQuads } from '@/cube/features/decor';
import { happening, type NearPortals } from '@/cube/features/happenings';
import { strolled } from '@/cube/widgets/strolls';

import { creaturesOut, type Heard } from '../../cast';
import type { Flooded } from '../../lens';
import type { Mesh } from './cube-mesh';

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
 * What goes on by itself in `mesh`'s rooms at a moment: its quads, and apart
 * from those the quads of the `creatures` abroad there, each in its room's
 * frame, the sounds, and the water.
 */
export function goingOn(
  mesh: Mesh,
  { clock, epochMs }: Moment,
  { portalNear, world, offHook }: Bearing,
): Flooded & { quads: Quad[]; creatures: Quad[]; heard: Heard[] } {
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
  const abroad = creaturesOut(mesh, { world, epochMs, strolled });
  quads.push(...turningIn(mesh, { epochMs }));
  heard.push(...abroad.heard);
  return { quads, creatures: abroad.quads, heard, ...pick(abroad, 'flooded') };
}
