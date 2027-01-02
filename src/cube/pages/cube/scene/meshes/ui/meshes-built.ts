import { pick } from '@/kernel/shared/lib/collections';

import { finished } from '@/arcade/shared/steps';

import type { Emptied } from '@/cube/entities/ledger';
import { type InRoomOf, roomKey } from '@/cube/entities/world';

import { readyAhead, viewsAhead, walkAhead } from '../../../maze';
import type { Renderer } from '../../../painter';
import { build, type Building, floorsFor, type Played } from '../../../room';
import type { Clocked } from '../../contract';
import { createBuilds } from '../lib/builds';
import { inTurns } from '../lib/in-turns';
import type { Target } from '../lib/mesh-target';

/** A mesh, and what it was built for. */
export type Built = Played & Target;

/** What meshes are built by and uploaded to. */
export type Uploading = Building & {
  /** The renderer, null before it is made and once it is disposed. */
  renderer: () => Renderer | null;
  /** The rooms with nothing left lying in them, read whenever some are built. */
  emptied: () => Emptied;
};

type Showing = Uploading & {
  now: Clocked['now'];
  /** The pill taken, null for none. */
  taken: () => InRoomOf | null;
};

/** The one mesh a scene has on the GPU, built anew for each target it is asked for. */
export function meshesBuilt({
  copy,
  lots,
  onError,
  now,
  renderer,
  taken,
  emptied,
}: Showing) {
  let built: Built | null = null;
  /** The pill taken, and what is gone from the rooms, as the mesh last uploaded draws them. */
  let uploaded: { taken: string; emptied: Emptied } | null = null;

  const shortOf = () => {
    const pill = taken();
    return {
      taken: pill === null ? '' : roomKey(pill.room),
      emptied: emptied(),
    };
  };

  const buildFor = createBuilds<Target>(async (target) => {
    const { pose, ajar: opened, stride } = target;
    const past = stride?.past;
    await readyAhead(pose, opened, past);
    const mesh = await build(
      pose,
      { copy, lots },
      { ...pick(target, 'leadsAway'), opened, past },
    );
    const short = shortOf();
    const scenery = await inTurns(mesh.faces(taken(), short.emptied));
    const floors = floorsFor(mesh, scenery, pose);
    await Promise.all([
      renderer()?.prepare(floors),
      pose.n === 1 ? renderer()?.prepareOutside() : null,
    ]);
    return () => {
      const on = renderer();
      if (on === null) return;
      on.own.upload(scenery);
      uploaded = short;
      built = { ...target, mesh, lenses: new Set(floors) };
      const readying =
        stride === null
          ? walkAhead(mesh, pose, now())
          : viewsAhead(mesh.rooms, stride.onward, now());
      readying.catch(onError);
    };
  }, onError);

  return {
    /** The build of the mesh for `target`: the one under way, or a new one. */
    ask: (target: Target) => buildFor(target, target.key),
    /** The mesh to be drawn by now: the last one shown, null before the first. */
    shown: (): Built | null => built,
    /** Has the one shown short of what is gone from its rooms by now. */
    settle: (): void => {
      if (built === null) return;
      const short = shortOf();
      if (
        uploaded?.taken === short.taken &&
        uploaded.emptied === short.emptied
      ) {
        return;
      }
      const scenery = finished(built.mesh.faces(taken(), short.emptied));
      renderer()?.own.upload(scenery);
      uploaded = short;
    },
  };
}
