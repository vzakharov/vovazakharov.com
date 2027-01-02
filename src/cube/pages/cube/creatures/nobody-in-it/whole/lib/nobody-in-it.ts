import { stayAt } from '@/cube/features/creatures';
import { NOTHING, shown } from '@/cube/features/happenings';

import { type CreatureAct, soundingAt } from '../../../scene';
import { bodyOf } from '../../figure';
import { nobodysNight } from '../../night';
import {
  followedIn,
  heardClimbing,
  heardDoing,
  mouthOf,
  saidIn,
  wayOutIn,
} from '../../outing';
import { mouthAt } from '../../speech';
import { wholeAt } from './being';
import { climbing } from './climb';

/**
 * A disguise with nobody in it, all night: everything one puts on to be somebody
 * else, drawn without the head that goes under it, and out to find one.
 */
export const nobodyInIt: CreatureAct = (scene) => {
  const { creature, night, stays, climbedFor, settingOf } = scene;
  const { sinceDusk: since, untilDawn: left } = scene;
  const lasts = since + left;
  const stay = stayAt(stays, since);
  const setting = settingOf(stay.room);
  if (setting === null) return NOTHING;
  const round = nobodysNight(creature, night, stays).roundOf(stay, setting);
  const wayOut = wayOutIn(scene, stay);
  const followed = followedIn(stay, round, scene, lasts, wayOut);
  const isOut = climbedFor >= creature.climbTakes;
  if (!isOut && wayOut === null) return NOTHING;
  const being =
    isOut || wayOut === null
      ? wholeAt(followed, since)
      : climbing(climbedFor, since, creature, wayOut, followed);
  const { posture, placeOf, legs } = being;
  const yawns = mouthAt(saidIn(stay, round, lasts), since);
  const gesture = { ...posture.gesture, yawns };
  return shown(
    bodyOf(setting.room, creature.lines, gesture, placeOf, legs),
    soundingAt(
      isOut ? heardDoing(round) : heardClimbing(lasts),
      scene,
      mouthOf(followed, since),
    ),
  );
};
