import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { NearPortals } from '@/cube/features/happenings';
import type { World } from '@/cube/features/link';

import { keepTrack, type Rooms, type Track, visitorAt } from '../../../others';
import { bodiesDrawn, type InView } from '../../../room';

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
  const stop = world.onPresence((presence) => {
    const { id, pose } = presence;
    if (pose === null) tracks.delete(id);
    else keepTrack(tracks, presence, visitorAt(pose));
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
          saidBy: () => [],
          hears: () => false,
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
