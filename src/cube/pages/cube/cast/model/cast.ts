import { keptIn } from '@/kernel/shared/cache';
import { pick } from '@/kernel/shared/lib/collections';

import type { InWorld, WorldAt } from '@/cube/entities/ledger';
import {
  type Ajar,
  type InRoomOf,
  nightLasting,
  type Quad,
  type Room,
  roomBeyond,
  roomKey,
  type Setting,
  type Settings,
} from '@/cube/entities/world';
import {
  type Creature,
<<<<<<< HEAD
  homesAmong,
=======
  hungIn,
>>>>>>> origin/main
  type NightOut,
  outingOf,
  type Stay,
  stayAt,
  staysAsTold,
  type Strolled,
} from '@/cube/features/creatures';
import type { RoomSound } from '@/cube/features/happenings';
<<<<<<< HEAD
import { plantedMaze, plantedTraits } from '@/cube/features/player';
=======
import { plantedPace } from '@/cube/features/player';
>>>>>>> origin/main
import { LAWS } from '@/cube/features/sound';
import { cryOf, type ShutIn } from '@/cube/features/voice';
import type { Song, Tuned } from '@/cube/widgets/jukebox';

import {
  catInAMug,
  type CreatureAct,
  type Cried,
  type CryOfNight,
  dancedTo,
  dancersCry,
  dancingOne,
  fishInShoes,
  fishsFlood,
  type FloodAct,
  floodsHeard,
  jarren,
  jarrenHeard,
  type LastingAct,
  type NightScene,
  nobodyHeard,
  nobodyInIt,
  type OutAllNight,
  sidelong,
  soundingAt,
  swingsOf,
  swung,
  tapHeard,
  thresholdOf,
} from '../../creatures';
import type { Flooded } from '../../lens';
import { bandAt } from './band';

/**
 * What a creature does with its night, what of that goes on being heard, the
 * water of its that stands in a room, and what music there is to it; and what
 * it cries with of the evening before, where that is not `voice`'s to say.
 */
type Part = {
  act: CreatureAct;
  lasting?: LastingAct;
  floods?: FloodAct;
  songs?: (out: OutAllNight) => readonly Song[];
  cry?: CryOfNight;
};

/** Each one's part, by its `name`. */
const CAST: ReadonlyMap<string, Part> = new Map([
  ['sidelong', { act: sidelong }],
  ['dancing-one', { act: dancingOne, songs: dancedTo, cry: dancersCry }],
  ['cat-in-a-mug', { act: catInAMug, lasting: tapHeard }],
  ['nobody-in-it', { act: nobodyInIt, lasting: nobodyHeard }],
  ['jarren', { act: jarren, lasting: jarrenHeard }],
  [
    'fish-in-shoes',
    { act: fishInShoes, lasting: floodsHeard, floods: fishsFlood },
  ],
]);

function partOf({ name }: Creature): Part {
  const part = CAST.get(name);
  if (part === undefined) throw new Error(`Nobody told ${name} what to do`);
  return part;
}

/** A sound a room is making, and the room, in whose frame it is. */
export type Heard = RoomSound & InRoomOf;

/** An instant of a world, and where creatures go in it. */
type Now = WorldAt & { strolled: Strolled };

/** The restrooms creatures climb out of in a world, by the drawings it was told with. */
<<<<<<< HEAD
const homes = new WeakMap<object, ReturnType<typeof homesAmong>>();

function homesIn({ world: { drawings } }: InWorld) {
  const known = homes.get(drawings);
  if (known !== undefined) return known;
  const found = homesAmong(plantedMaze, drawings);
  homes.set(drawings, found);
  return found;
}
=======
const homes = new WeakMap<object, ReturnType<typeof hungIn>>();

const homesIn = ({ world: { drawings } }: InWorld) =>
  keptIn(homes, drawings, hungIn);
>>>>>>> origin/main

/** The night each creature is last known to have been out in, and its stays. */
const nights = new Map<string, { night: number; stays: readonly Stay[] }>();

/** The stays of a night, the same array for as long as it is asked about; null while its stroll is not known. */
function staysIn(
  creature: Creature,
  out: NightOut,
  strolled: Strolled,
): readonly Stay[] | null {
  const key = `${creature.name} ${roomKey(out.hangsIn)}`;
  const { night } = out;
  const known = nights.get(key);
  if (known?.night === night) return known.stays;
  const stays = staysAsTold(creature, out, strolled);
  if (stays !== null) nights.set(key, { night, stays });
  return stays;
}

/** Every creature that is out of its paper, or on its way, by as much as is known of its night. */
function abroad({ world, epochMs, strolled }: Now) {
  return homesIn({ world }).flatMap(([, hangsIn]) => {
    const pace = plantedPace(hangsIn);
    const outing = outingOf(world.drawings.get(roomKey(hangsIn)), pace, {
      epochMs,
    });
    if (outing === null) return [];
    const nightLasts = nightLasting(pace);
    const { creature, night } = outing;
    const stays = staysIn(creature, { night, hangsIn, nightLasts }, strolled);
    return stays === null ? [] : [{ ...outing, epochMs, stays }];
  });
}

/** The doors a night leads through, each from the `room` it is left by, and when it is. */
const doorsIn = ({
  creature: { strolls },
  stays,
}: ReturnType<typeof abroad>[number]) =>
  strolls === null
    ? []
    : stays.flatMap(({ room, leaves, to: crosses }) =>
        leaves?.hasLeaf === true
          ? [
              {
                room,
                leaves,
                crossing: {
                  ...pick(strolls, 'speed', 'trails', 'kicks'),
                  crosses,
                },
              },
            ]
          : [],
      );

/** How high up a door is heard from, in room sides, and how loud its hinges are and its falling to. */
const HINGE_UP = 0.2;
const CREAKS = 0.3;
const SHUTS = 0.4;

/** The doors swinging at an instant: hinges in the room gone out of, and the leaf falling to behind whoever went, both where a room is there to hear them in. */
const doorsHeard = (scene: NightScene): Heard[] =>
  doorsIn(scene).flatMap(({ room, leaves, crossing }) => {
    const { opens, shut } = swingsOf(crossing);
    const heardAt = (where: Room, isInto: boolean, cried: Cried): Heard[] => {
      if (scene.settingOf(where) === null) return [];
      const { u, v } = thresholdOf(leaves, isInto).on;
      return soundingAt([cried], scene, [u, HINGE_UP, v]).map((sound) => ({
        ...sound,
        room: where,
      }));
    };
    return [
      ...heardAt(room, false, ['creak', opens, CREAKS]),
      ...heardAt(roomBeyond(leaves), true, ['thud', shut, SHUTS]),
    ];
  });

/** What the creatures abroad at an instant show in the rooms `settingOf` knows, and sound like there, and the water one of them has standing in one. */
export function creaturesOut(
  { settingOf }: Settings,
  now: Now,
): Flooded & { quads: Quad[]; heard: Heard[] } {
  const quads: Quad[] = [];
  const heard: Heard[] = [];
  let flooded: Flooded['flooded'] = null;
  for (const out of abroad(now)) {
    const scene = { ...out, settingOf };
    const { act, floods } = partOf(out.creature);
    const { quads: own, sounds } = act(scene);
    flooded ??= floods?.(scene) ?? null;
    const { room } = stayAt(out.stays, out.sinceDusk);
    quads.push(...own);
    for (const sound of sounds) heard.push({ ...sound, room });
    heard.push(...doorsHeard(scene));
  }
  return { quads, heard, flooded };
}

const ownCry = (creature: Creature | null): CryOfNight | undefined =>
  creature === null ? undefined : partOf(creature).cry;

/** What `creature`, null for whoever is none yet, cries with in its paper on the evening of `night`; null while that is still being made. */
export function cryBefore(
  creature: Creature | null,
  night: number,
): ShutIn | null {
  const own = ownCry(creature);
  return own === undefined ? cryOf(creature?.name ?? null) : own.soon(night);
}

/** The same, never null, for whoever can wait for it. */
export const cryTaken = (creature: Creature | null, night: number): ShutIn =>
  ownCry(creature)?.atOnce(night) ?? cryOf(creature?.name ?? null);

/** Music that goes with creatures on `ear`'s floor, each where whoever it is for is by then. */
export const bandsOut = (
  { n }: Room,
  now: Now,
): Array<Tuned & ReturnType<typeof bandAt>> =>
  abroad(now).flatMap((out) => {
    const { songs } = partOf(out.creature);
    const { stays, sinceDusk: second } = out;
    const band = songs === undefined ? null : bandAt(stays, second);
    if (songs === undefined || band?.room.n !== n) return [];
    return [{ ...band, songs: songs(out), second }];
  });

/** Room sides past which nothing a creature is long at is heard. */
const HEARD_WITHIN = 1 + Math.max(LAWS.water.carries, LAWS.voice.carries);

const isNear = (ear: Room, { n, x, y }: Room): boolean =>
  n === ear.n &&
  Math.hypot(Number(x - ear.x), Number(y - ear.y)) <= HEARD_WITHIN;

/** What creatures are long at, or about to be, near `ear`, in rooms seen or not, each as `settingAt` has it. */
export const creaturesLasting = (
  ear: Room,
  settingAt: (room: Room) => Setting,
  now: Now,
): Array<ReturnType<LastingAct>[number]> =>
  abroad(now).flatMap(
    (out) =>
      partOf(out.creature).lasting?.({
        ...out,
        settingOf: (room) => (isNear(ear, room) ? settingAt(room) : null),
      }) ?? [],
  );

/** How deep a creature has the water stand in `room` at an instant, as `settingAt` has that, in room sides: 0 where none has. */
export function waterIn(
  room: Room,
  settingAt: (room: Room) => Setting,
  now: Now,
): number {
  const settingOf = (asked: Room): Setting | null =>
    roomKey(asked) === roomKey(room) ? settingAt(asked) : null;
  const floods = abroad(now).map(
    (out) =>
      partOf(out.creature).floods?.({ ...out, settingOf })?.waterline ?? 0,
  );
  return Math.max(0, ...floods);
}

/** The doors creatures have open at an instant, going from one room to the next. */
export const doorsAjar = (now: Now): Ajar[] =>
  abroad(now).flatMap((out) =>
    doorsIn(out).flatMap(
      ({ leaves, crossing }) => swung(leaves, crossing, out.sinceDusk) ?? [],
    ),
  );
