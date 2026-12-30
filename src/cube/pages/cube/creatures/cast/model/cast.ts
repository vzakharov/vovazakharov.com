import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { InWorld } from '@/cube/entities/ledger';
import {
  type Ajar,
  type InRoomOf,
  nightLasting,
  type Quad,
  type Room,
  roomAt,
  roomKey,
  restroomPace,
} from '@/cube/entities/world';
import {
  type Creature,
  madeOf,
  type NightOut,
  outingOf,
  type Stay,
  stayAt,
  staysOf,
  strollOf,
  type StrollAsked,
  type Visit,
} from '@/cube/features/creatures';
import type { RoomSound } from '@/cube/features/happenings';

import { rolledTraits } from '../../../maze';
import { catInAMug } from '../../cat-in-a-mug';
import { dancingOne } from '../../dancing-one';
import { isSwinging, swung } from '../../roam';
import { type CreatureAct, type Settings, stayingHome } from '../../scene';
import { sidelong } from '../../sidelong';

/** What each creature does with its night, by its `name`. */
const CAST: Readonly<Record<string, CreatureAct>> = {
  sidelong: stayingHome(sidelong),
  'dancing-one': stayingHome(dancingOne),
  'cat-in-a-mug': catInAMug,
};

/** A sound a room is making, and the room, in whose frame it is. */
export type Heard = RoomSound & InRoomOf;

/** Tells the rooms of a stroll, null while they are not known; one stroll's are the same array each time. */
type Strolled = (asked: StrollAsked) => readonly Visit[] | null;

/** An instant of a world, and where creatures go in it. */
type Now = InWorld & AtEpoch & { strolled: Strolled };

/** The restrooms creatures climb out of in a world, by the drawings it was told with. */
const homes = new WeakMap<object, ReadonlyArray<readonly [Creature, Room]>>();

function homesIn({ world: { drawings } }: InWorld) {
  const known = homes.get(drawings);
  if (known !== undefined) return known;
  const found = [...drawings].flatMap(([key, pinned]) => {
    const creature = madeOf(pinned);
    return creature === null ? [] : [[creature, roomAt(key)] as const];
  });
  homes.set(drawings, found);
  return found;
}

/** The night each creature is last known to have been out in, and its stays. */
const nights = new Map<string, { night: number; stays: readonly Stay[] }>();

/** The stays of a night, the same array for as long as it is asked about; null while its stroll is not known. */
function staysIn(
  creature: Creature,
  out: NightOut,
  strolled: Strolled,
): readonly Stay[] | null {
  const key = `${creature.name} ${roomKey(out.hangsIn)}`;
  const known = nights.get(key);
  if (known?.night === out.night) return known.stays;
  const asked = strollOf(creature, out);
  const visits = asked === null ? [] : strolled(asked);
  if (visits === null) return null;
  const stays = staysOf(creature, out, visits);
  nights.set(key, { night: out.night, stays });
  return stays;
}

/** Every creature that is out of its paper, or on its way, by as much as is known of its night. */
function abroad({ world, epochMs, strolled }: Now) {
  return homesIn({ world }).flatMap(([{ name }, hangsIn]) => {
    const { grain } = rolledTraits.room.at(hangsIn);
    const pace = restroomPace(hangsIn, grain);
    const outing = outingOf(world.drawings.get(roomKey(hangsIn)), pace, {
      epochMs,
    });
    if (outing === null) return [];
    const nightLasts = nightLasting(pace);
    const { creature, night } = outing;
    const stays = staysIn(creature, { night, hangsIn, nightLasts }, strolled);
    return stays === null ? [] : [{ ...outing, name, epochMs, stays }];
  });
}

/** What the creatures abroad at an instant show in the rooms `settingOf` knows, and sound like there. */
export function creaturesOut(
  { settingOf }: Settings,
  now: Now,
): { quads: Quad[]; heard: Heard[] } {
  const quads: Quad[] = [];
  const heard: Heard[] = [];
  for (const { name, ...out } of abroad(now)) {
    const act = CAST[name];
    if (act === undefined) throw new Error(`Nobody told ${name} what to do`);
    const { quads: own, sounds } = act({ ...out, settingOf });
    const { room } = stayAt(out.stays, out.sinceDusk);
    quads.push(...own);
    for (const sound of sounds) heard.push({ ...sound, room });
  }
  return { quads, heard };
}

/** The doors creatures have open at an instant, going from one room to the next. */
export const doorsAjar = (now: Now): Ajar[] =>
  abroad(now).flatMap(({ stays, sinceDusk }) =>
    stays.flatMap(({ leaves, to }) =>
      leaves?.hasLeaf === true && isSwinging(to, sinceDusk)
        ? [swung(leaves, to, sinceDusk)]
        : [],
    ),
  );
