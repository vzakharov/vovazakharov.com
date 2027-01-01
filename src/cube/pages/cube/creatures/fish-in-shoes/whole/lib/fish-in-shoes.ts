import { keptIn } from '@/kernel/shared/cache';
import { pick } from '@/kernel/shared/lib/collections';

import type { Quad, Room, Setting, Vec3 } from '@/cube/entities/world';
import { type Stay, stayAt } from '@/cube/features/creatures';
import { NOTHING, shown } from '@/cube/features/happenings';

import {
  atHome,
  type CreatureAct,
  type NightScene,
  soundingAt,
} from '../../../scene';
import { DRIES } from '../../../wet';
import { type Being, fishAs, type Gone, SPILLS, trudging } from '../../acts';
import {
  climbingIn,
  climbingOut,
  goneIn,
  type Halfway,
  leaving,
  SHOE_LANDS,
} from '../../climb';
import { bodyPlacing, BOTH_LEGS, fishOf, MOUTH_CORNER } from '../../figure';
import {
  fishsNight,
  type Night,
  type Round,
  type Stretch,
  stretchAt,
} from '../../night';
import {
  bubbling,
  pooled,
  type Print,
  printed,
  printsOf,
  slopped,
  spat,
} from '../../water';
import { aboutIn } from './about';
import { climbHeard, heardOf } from './heard';

/** How high over its sole the top of a shoe is, in room sides, where its water comes out and goes in. */
const RIM_UP = 0.05;

/** One of its stays as it goes about that: what it does there, how it gets about, and where it puts its feet. */
type Visit = { round: Round; gone: Gone; steps: readonly Print[] };

const visits = new WeakMap<Round, Visit>();

/** It, worked out once for all the frames it is told of in. */
function visitOf(
  whole: Night,
  { creature }: NightScene,
  stay: Stay,
  setting: Setting,
): Visit {
  const round = whole.roundOf(stay, setting);
  return keptIn(visits, round, () => {
    const gone = goneIn(whole, stay, setting, creature.climbTakes);
    return { round, gone, steps: printsOf(gone, [stay.from, stay.to]) };
  });
}

/** What it has left on the floors of the rooms it was in a moment ago, and of the one it is in. */
const trail = (whole: Night, scene: NightScene): Quad[] =>
  whole.planned
    .filter(
      ({ during: { from, to } }) =>
        scene.sinceDusk > from && scene.sinceDusk < to + DRIES,
    )
    .flatMap(({ during: stay }) => {
      const setting = scene.settingOf(stay.room);
      if (setting === null) return [];
      const { steps } = visitOf(whole, scene, stay, setting);
      return printed(setting.room, steps, scene.sinceDusk);
    });

/** It as it is at an instant: what of it is seen, what it has spilt, and where it is heard from. */
type Seen = Halfway & { water: Quad[] };

/** Climbing out of its paper, or back in; null all the time between, and where that is too far off. */
function climbing(scene: NightScene, { gone }: Visit): Seen | null {
  const { creature, climbedFor, sinceDusk: since, untilDawn: left } = scene;
  if (climbedFor >= creature.climbTakes) return null;
  const home = atHome(scene);
  if (home === null) return null;
  const { spot, setting } = home;
  if (left < since) {
    return { ...climbingIn(spot, creature, gone, since, left), water: [] };
  }
  const leaves = leaving(creature);
  const { feet } = trudging(gone, 0);
  const water = BOTH_LEGS.flatMap((leg) => {
    const [u, , v] = feet[leg].at;
    return slopped(
      setting.room,
      [u, RIM_UP, v],
      since - leaves[leg] - SHOE_LANDS,
      {
        share: 0.5,
        lasts: 0.35,
        yaw: 0,
        veers: Math.PI,
      },
    );
  });
  return { ...climbingOut(spot, creature, gone, since), water };
}

const lipsAt = ({ stands, holds: stance, wags: phase }: Being): Vec3 =>
  bodyPlacing(stands, stance, phase)(MOUTH_CORNER);

/** The water `being` has let out of its shoes onto the floor, or is letting out, or has in its mouth. */
function spilt(
  room: Room,
  stretch: Stretch,
  being: Being,
  now: number,
): Quad[] {
  if (stretch.does === 'walk') return [];
  const { does, from, spot } = stretch;
  const { pool, feet } = being;
  const into = now - from;
  const [u, , v] = feet.front.at;
  return [
    ...(pool === null ? [] : pooled(room, spot.at, pool)),
    ...(does === 'spill'
      ? [
          ...slopped(room, [u, RIM_UP, v], into - SPILLS.treads - 0.3, {
            share: 1,
            lasts: 0.9,
            ...pick(spot.at, 'yaw'),
            veers: 1.1,
          }),
          ...spat(
            room,
            lipsAt(being),
            [u, feet.front.at[1] + RIM_UP, v],
            into,
          ),
        ]
      : []),
  ];
}

/** Out of its paper, and about a room. */
function about(
  { sinceDusk: now }: NightScene,
  { room }: Setting,
  { round, gone }: Visit,
): Seen {
  const stretch = stretchAt(round, now);
  const being = aboutIn(round, gone, now);
  return {
    fish: fishAs(being),
    water: [
      ...spilt(room, stretch, being, now),
      ...bubbling(room, stretch, (at) => aboutIn(round, gone, at), now),
    ],
    mouth: lipsAt(being),
  };
}

/**
 * A fish that has to go on foot, all night: both its eyes are on the one side of
 * it, and all the water it has is in its shoes. It tries the air of one room
 * after another, and where that will do it lets the water out, and swims.
 */
export const fishInShoes: CreatureAct = (scene) => {
  const { creature, night, stays, sinceDusk: since, untilDawn } = scene;
  const whole = fishsNight(creature, night, stays);
  const left = trail(whole, scene);
  const stay = stayAt(stays, since);
  const setting = scene.settingOf(stay.room);
  if (setting === null) return left.length === 0 ? NOTHING : shown(left);
  const visit = visitOf(whole, scene, stay, setting);
  const { fish, water, mouth } =
    climbing(scene, visit) ?? about(scene, setting, visit);
  const cries = [
    ...heardOf(visit.round, visit.steps),
    ...climbHeard(creature, since + untilDawn),
  ];
  return shown(
    [...fishOf(setting.room, fish), ...water, ...left],
    soundingAt(cries, scene, mouth),
  );
};
