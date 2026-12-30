import { type Altered, UNALTERED } from '@/cube/entities/ledger';
import {
  maze,
  mazeDoored,
  NIGHT,
  nightLasting,
  planted,
  type Quad,
  restroomPace,
  restroomTime,
  restroomsFrom,
  type Room,
  roomKey,
  type Setting,
  settingOf,
  times,
  traits,
  type Vec3,
  whenItSays,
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
import {
  creaturesOut,
  PLAY_INSTANT,
  worldWith,
} from '@/cube/pages/cube/index.node-safe';

const rolled = maze(planted);
const walls = mazeDoored(rolled);
const rolledTraits = traits(planted.seed);

/** The room a creature is in at an instant, what it shows there, and about where that is. */
export type Caught = { setting: Setting; quads: Quad[]; middle: Vec3 };

/** The first night a creature is out from the page's own instant on, in the restroom it hangs in where nobody has pinned it. */
export async function firstNight(creature: Creature, isHidden: boolean) {
  const home = homeOf(rolled, creature, () => false);
  const [restroom] = restroomsFrom(rolled, home, 1);
  if (restroom === undefined || roomKey(restroom.room) !== roomKey(home))
    throw new Error(`${roomKey(home)} is no restroom`);
  const inside = (room: Room): Setting =>
    settingOf(walls, rolledTraits, room, null);
  const pace = restroomPace(home, inside(home).grain);
  const falls = pace.isBackwards ? 24 - NIGHT.falls : NIGHT.falls;
  const fallsAt = whenItSays(pace, falls, { epochMs: PLAY_INSTANT });
  const nightLasts = nightLasting(pace);
  const pinned = {
    restroom: roomKey(home),
    pinnedAt: creature.pinnedAt,
    creature: creature.name,
    drawing: asDrawing(creature.lines),
    ...(isHidden ? { fate: 'hidden' as const } : {}),
  };
  const world: Altered = worldWith(UNALTERED, pinned);
  // A millisecond in, whichever way the instant it falls at was rounded.
  const { night } = restroomTime(pace, { epochMs: fallsAt + 1 });
  const out = { hangsIn: home, nightLasts, night };
  const asked = strollOf(creature, out);
  const visits = asked === null ? [] : await strollIn(planted, rolled, asked);
  const stays = staysOf(creature, out, visits);
  const settings = new Map<string, Setting>();
  const known = (room: Room): Setting => {
    const key = roomKey(room);
    const setting = settings.get(key) ?? inside(room);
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
      const middle = points.reduce<Vec3>(
        ([x, y, z], [u, up, v]) => [x + u, y + up, z + v],
        [0, 0, 0],
      );
      return {
        setting: known(room),
        quads: own,
        middle:
          points.length === 0
            ? [0.5, 0.1, 0.5]
            : times(middle, 1 / points.length),
      };
    },
  };
}
