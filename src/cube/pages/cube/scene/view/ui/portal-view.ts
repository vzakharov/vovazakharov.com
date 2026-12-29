import type { Seen } from '@/gpu/shared/view';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { Emptied } from '@/cube/entities/ledger';
import {
  type Ajar,
  beyondOf,
  doorFrame,
  type Facing,
  farSideOf,
  type Pose,
  type Quad,
  roomBeyond,
  roomKey,
  wayThrough,
} from '@/cube/entities/world';
import type { NearPortals } from '@/cube/features/happenings';

import { litFrom, poseIn } from '../../../lens';
import { readyAhead } from '../../../maze';
import { floorsIn } from '../../../mesh';
import {
  doorwayOpening,
  type Renderer,
  seenBeyond,
  type Through,
} from '../../../painter';
import {
  build,
  type Building,
  cctvQuadsIn,
  type Mesh,
  type Meshed,
  type RoomsInView,
<<<<<<< HEAD:src/cube/pages/cube/ui/portal-view.ts
} from './cube-mesh';
import { turningIn } from './going-on';
import { readyAhead } from './maze-ahead';
import type { Through } from './portal-pass';
import type { Renderer } from './renderer';
import type { WithVisitors } from './visitors';
=======
} from '../../../room';
import type { WithVisitors } from '../../contract';
>>>>>>> origin/main:src/cube/pages/cube/scene/view/ui/portal-view.ts

/** What the rooms through a portal door are built by and uploaded to. */
type Showing = Building & {
  /** The renderer, null before it is made and once it is disposed. */
  renderer: () => Renderer | null;
  /** Read whenever rooms are built. */
  emptied: () => Emptied;
};

/** One frame's door and the eye that may see through it, at the frame's instant. */
type Glance = Seen &
  AtEpoch &
  NearPortals &
  Meshed &
  WithVisitors & {
    /** The door the body holds open, if any. */
    door: Ajar | null;
    /** The door's leaf as the frame draws it. */
    leaf: readonly Quad[];
    /** The eye, and the pose the mesh drawn was built for. */
    at: Pose;
    frame: Pose;
  };

export type PortalView = {
  /**
   * What `glance`'s door shows, null where it is no open portal or its rooms
   * are not built yet. Builds them the first time they are asked for, and
   * again once the door leads elsewhere, showing where it led until then.
   */
  through: (glance: Glance) => (Through & RoomsInView) | null;
  /** Resolves once the rooms last asked for are built and uploaded, or failed to be. */
  settled: () => Promise<void>;
};

const wayKey = ({ isEast, toward, ...room }: Facing): string =>
  `${roomKey(room)}${isEast ? 'e' : 's'}${String(toward)}`;

export function createPortalView({
  copy,
  lots,
  emptied,
  onError,
  renderer,
}: Showing): PortalView {
  /** The rooms uploaded: the way into them, and the way out they are built past. */
  let shown: {
    key: string;
    way: Facing;
    far: Facing;
    mesh: Mesh;
    floors: Set<number>;
  } | null = null;
  let building: string | null = null;
  let pending = Promise.resolve();

  const show = async (
    key: string,
    way: Facing,
    far: Facing,
    epochMs: number,
  ): Promise<void> => {
    const beyond = roomBeyond(far);
    const frame = poseIn(beyond);
    await readyAhead(beyond, epochMs);
    if (building !== key) return;
    const mesh = await build(frame, copy, lots(), null, far);
    const rooms = mesh.faces(null, emptied());
    // The far floor's own shader too, which the eye sees through on arrival.
    const floors = floorsIn([rooms]);
    await Promise.all([
      renderer()?.prepare(floors, way.n),
      renderer()?.prepare([far.n]),
    ]);
    if (building !== key) return;
    renderer()?.uploadBeyond(rooms, way.n);
    shown = { key, way, far, mesh, floors: new Set(floors) };
  };

  return {
    through: ({ door, leaf, at, frame, mesh, others, ...glance }) => {
      const { epochMs, portalNear, ...seen } = glance;
      if (door?.n !== frame.n) return null;
      const way = wayThrough(door, at);
      const far = farSideOf(way, epochMs);
      if (far === null) return null;
      const key = `${wayKey(way)}>${wayKey(far)}`;
      if (shown?.key !== key && building !== key) {
        building = key;
        pending = show(key, way, far, epochMs).catch(onError);
      }
      if (shown === null || wayKey(shown.way) !== wayKey(way)) return null;
      const placing = beyondOf(frame, way, shown.far);
      const { mesh: view, floors } = shown;
      const { rooms } = view;
      const people = others?.draw(view, floors, { epochMs, portalNear });
      const moving = [
        ...(people?.quads ?? []),
        ...turningIn(view, { epochMs }),
      ];
      return {
        rooms,
        moving: moving.length === 0 ? null : view.stood(moving),
        badges: view.badges(people?.badges ?? []),
        seen: {
          ...seenBeyond(placing, seen),
          fire: litFrom(roomBeyond(shown.far), people?.fires ?? []),
        },
        opening: doorwayOpening(placing.to, way),
        door: mesh.stood([...doorFrame(door), ...leaf]),
      };
    },
    settled: async () => pending,
  };
}
