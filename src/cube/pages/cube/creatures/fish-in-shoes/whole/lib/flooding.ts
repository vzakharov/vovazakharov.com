import { stayAt } from '@/cube/features/creatures';

import type { FloodAct } from '../../../scene';
import { FISH_PENS } from '../../figure';
import { fishsNight, floodAt, stretchAt } from '../../night';

/** The water it has let out of its shoes, from when that has the whole floor of the room it is in until it is a pool about them again. */
export const fishsFlood: FloodAct = (scene) => {
  const { creature, night, stays, sinceDusk: now } = scene;
  const stay = stayAt(stays, now);
  const setting = scene.settingOf(stay.room);
  if (setting === null) return null;
  const round = fishsNight(creature, night, stays).roundOf(stay, setting);
  const { does, from, to } = stretchAt(round, now);
  if (does !== 'flood') return null;
  const { level } = floodAt(now - from, to - from);
  return level === 0
    ? null
    : { setting, waterline: level, dye: FISH_PENS.water };
};
