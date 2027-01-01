import { pick } from '@/kernel/shared/lib/collections';

import { type Altered, UNALTERED } from '@/cube/entities/ledger';
import {
  NIGHT,
  nightLasting,
  planted,
  restroomPace,
  restroomsFrom,
  restroomTime,
  type Room,
  roomAt,
  roomKey,
  type Setting,
  type Vec3,
  whenItSays,
  type WithQuads,
} from '@/cube/entities/world';
import {
  asDrawing,
  type Creature,
  homeOf,
  stayAt,
  staysOf,
  strollIn,
  strollOf,
} from '@/cube/features/creatures';
import { plantedMaze, plantedSetting } from '@/cube/features/player';
import {
  creaturesOut,
  PLAY_INSTANT,
  worldWith,
} from '@/cube/pages/cube/index.node-safe';

/** The room a creature is in at an instant, what it shows there, and about where that is. */
export type Caught = WithQuads & { within: Setting; whereabouts: Vec3 };

/** Which night of a creature to look at: one its drawing is hidden in, and one out of a restroom nobody pinned it in. */
type Looked = { asHidden: boolean; isElsewhere: boolean };

/**
 * The first night a creature is out from the page's own instant on, in the
 * restroom its player pinned it in, or elsewhere: in one rolled by its name, on
 * whatever floor, its `homeFloor` or not.
 */
export async function firstNight(
  creature: Creature,
  { asHidden, isElsewhere }: Looked,
) {
  const home = isElsewhere
    ? homeOf(plantedMaze, pick(creature, 'name'), () => false)
    : roomAt(creature.restroom);
  const [restroom] = restroomsFrom(plantedMaze, home, 1);
  if (restroom === undefined || roomKey(restroom.room) !== roomKey(home))
    throw new Error(`${roomKey(home)} is no restroom`);
  const pace = restroomPace(home, plantedSetting(home).grain);
  const falls = pace.isBackwards ? 24 - NIGHT.falls : NIGHT.falls;
  const fallsAt = whenItSays(pace, falls, { epochMs: PLAY_INSTANT });
  const nightLasts = nightLasting(pace);
  const { name, pinnedAt, lines } = creature;
  const pinned = {
    restroom: roomKey(home),
    pinnedAt,
    creature: name,
    drawing: asDrawing(lines),
    ...(asHidden ? { fate: 'hidden' as const } : {}),
  };
  const world: Altered = worldWith(UNALTERED, pinned);
  // A millisecond in, whichever way the instant it falls at was rounded.
  const { night } = restroomTime(pace, { epochMs: fallsAt + 1 });
  const out = { hangsIn: home, nightLasts, night };
  const asked = strollOf(creature, out);
  const visits =
    asked === null ? [] : await strollIn(planted, plantedMaze, asked);
  const stays = staysOf(creature, out, visits);
  const settings = new Map<string, Setting>();
  const known = (room: Room): Setting => {
    const key = roomKey(room);
    const setting = settings.get(key) ?? plantedSetting(room);
    settings.set(key, setting);
    return setting;
  };
  return {
    restroom,
    pinned,
    stays,
    lasts: nightLasts,
    /** The instant `since` seconds after the night falls, or before it ends where that is negative, in ms since the epoch. */
    instantAt: (since: number): number =>
      fallsAt + 1000 * (since < 0 ? nightLasts + since : since),
    caughtAt: (epochMs: number): Caught => {
      const { room } = stayAt(stays, (epochMs - fallsAt) / 1000);
      const { quads } = creaturesOut(
        { settingOf: known },
        { world, epochMs, strolled: () => visits },
      );
      const own = quads.filter((quad) => roomKey(quad.room) === roomKey(room));
      const points = own.flatMap(({ corners }) => [...corners]);
      const mean = (axis: 0 | 1 | 2): number =>
        points.reduce((sum, point) => sum + point[axis], 0) / points.length;
      return {
        within: known(room),
        quads: own,
        whereabouts:
          points.length === 0 ? [0.5, 0.1, 0.5] : [mean(0), mean(1), mean(2)],
      };
    },
  };
}
