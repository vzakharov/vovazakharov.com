import { clamp } from '@/scene/shared/lib/ease';

import type { Quad, Setting } from '@/cube/entities/world';
import { stayAt } from '@/cube/features/creatures';
import { fittedIn } from '@/cube/features/decor';
import { NOTHING, shown } from '@/cube/features/happenings';

import { atHome, type CreatureAct, type NightScene } from '../../../scene';
import { bodyOf, hung } from '../../figure';
import {
  type Night,
  nightOf,
  type Round,
  stallSpotIn,
  stretchAt,
} from '../../night';
import { aboutIn, wetAt } from './about';
import type { Being } from './being';
import { climbing } from './climb';
import { climbHeard, doingHeard, soundingAt } from './heard';
import { DRIES, dripped, splashed } from './water';

/** How far the water stands off level where the mug leans so much. */
const levelAt = (lean: number, more: number): number =>
  clamp(Math.tan(clamp(lean, -0.6, 0.6)) + more, -0.6, 0.6);

/** Climbing out of its paper, or back in; null all the time between, and where that is too far off. */
function climbingIn(scene: NightScene): Being | null {
  const { sinceDusk: since, climbedFor, creature } = scene;
  if (climbedFor >= creature.climbTakes) return null;
  const home = atHome(scene);
  if (home === null) return null;
  const { setting, spot } = home;
  const [ends, fitted] = [stallSpotIn(setting), fittedIn(setting)];
  if (ends === null || fitted === null) return null;
  const { pan } = fitted;
  return climbing(climbedFor, since, scene, { spot, pan, ends });
}

/** What it has dripped in the rooms it was in a moment ago, and in the one it is in. */
const drippedIn = (
  { planned, roundOf }: Night,
  { sinceDusk: since, settingOf }: NightScene,
): Quad[] =>
  planned
    .filter(({ stay: { from, to } }) => since > from && since < to + DRIES)
    .flatMap(({ stay }) => {
      const setting = settingOf(stay.room);
      return setting === null
        ? []
        : dripped(setting.room, roundOf(stay, setting), since);
    });

/** The cat in `being` as it is seen and heard in the room it is in. */
function shownIn(
  { room }: Setting,
  being: Being,
  round: Round,
  {
    sinceDusk: since,
    untilDawn: left,
    climbedFor,
    creature,
    epochMs,
  }: NightScene,
) {
  const { pose, steps, brimful, sloshing, stands, placeOf } = being;
  const [bowed, rocked] = pose.lean;
  const slosh = [
    levelAt(bowed, sloshing / 2),
    levelAt(rocked, sloshing),
  ] as const;
  const hang = hung(pose);
  const crown = stands(hang([0, 1000, 0]));
  const rim = stands(hang([306, 812, 0]));
  const isOut = climbedFor >= creature.climbTakes;
  const cries = isOut ? doingHeard(round) : climbHeard(since + left);
  return {
    quads: [
      ...bodyOf(room, { pose, steps, brimful, slosh }, placeOf),
      ...(isOut
        ? splashed(room, stretchAt(round, since), { rim, crown }, since)
        : []),
    ],
    sounds: soundingAt(cries, since, epochMs / 1000 - since, crown),
  };
}

/**
 * A mug with a cat in it, all night: the green pen drew the mug, which wants to
 * be full and to be drunk from, and the blue one the cat, which has no say in
 * where the legs go, and is held by the ear.
 */
export const catInAMug: CreatureAct = (scene) => {
  const { creature, night, stays, sinceDusk: since, settingOf } = scene;
  const whole = nightOf(creature, night, stays);
  const drips = drippedIn(whole, scene);
  const stay = stayAt(stays, since);
  const setting = settingOf(stay.room);
  if (setting === null) return drips.length === 0 ? NOTHING : shown(drips);
  const round = whole.roundOf(stay, setting);
  const being =
    climbingIn(scene) ?? aboutIn(round, since, wetAt(whole.planned, since));
  const { quads, sounds } = shownIn(setting, being, round, scene);
  return shown([...quads, ...drips], sounds);
};
