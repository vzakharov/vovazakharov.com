import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { NearPortals } from '@/cube/features/happenings';

import { moved, seedOf, type Track, visitorAt } from '../lib/visitors';
import type { Rooms } from '../lib/watching';
import { bodiesDrawn, type InView } from './bodies-drawn';
import type { World } from './world';

/**
 * The beings in the rooms a picture shows, wherever the player is: `world` is
 * asked about those rooms, and no others, until `dispose`. A picture has no
 * players in it.
 */
export function filmed(world: World) {
  /** Everybody the page is told of: a being looks at the player it hunts. */
  const tracks = new Map<string, Track>();
  let epoch = world.epoch();
  /** The rooms the world knows to be shown. */
  let asked: Rooms | null = null;
  const stop = world.onPresence(({ id, pose, step, being: told }) => {
    if (pose === null) {
      tracks.delete(id);
      return;
    }
    const being = told && { ...told, seed: seedOf(id) };
    tracks.set(
      id,
      moved(tracks.get(id), visitorAt(pose), performance.now(), {
        step,
        being,
      }),
    );
  });
  return {
    /** The beings in `view` on prepared `floors`, and their fires; the first of a new view waits for word of them. */
    draw: (
      view: InView,
      floors: ReadonlySet<number>,
      instant: AtEpoch & NearPortals,
    ) => {
      if (world.epoch() !== epoch) {
        epoch = world.epoch();
        tracks.clear();
        asked = null;
      }
      const { rooms } = view;
      if (asked !== rooms && world.film([...rooms.keys()])) asked = rooms;
      const { body } = world.told();
      const at = world.standsAt();
      return bodiesDrawn(
        tracks,
        {
          own:
            body === null || at === null
              ? null
              : { id: body, at: visitorAt(at) },
          shows: ({ being }) => being !== undefined,
        },
        view,
        floors,
        instant,
      );
    },
    dispose: () => {
      stop();
      tracks.clear();
      // Another picture may be shown by now, and its rooms asked about.
      if (asked !== null) world.film([]);
    },
  };
}
