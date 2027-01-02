import type { Quad } from '@/cube/entities/world';
import { stayAt } from '@/cube/features/creatures';
import { groundIn } from '@/cube/features/decor';
import { type Happening, NOTHING, shown } from '@/cube/features/happenings';

import {
  atHome,
  type CreatureAct,
  type NightScene,
  soundingAt,
} from '../../../scene';
import { climbing } from '../../climb';
import { figured, posed, standing } from '../../figure';
import { heldAt, HER_HEIGHT, homeBy, jarrensNight, ticksBy } from '../../night';
import { sayingsIn } from '../../talk';
import { mouthAt } from '../../voice';

/** How wide open her mouth is over the widest of what she says, a shout being 1. */
const SPEAKS_WIDE = 0.75;

/** Out of her paper, or back into it; nothing where that is too far off to be drawn. */
function climbedIn(scene: NightScene): Happening {
  const { creature, night, sinceDusk, climbedFor } = scene;
  const at = atHome(scene);
  if (at === null) return NOTHING;
  const { setting, spot } = at;
  const { room } = setting;
  const { quads, cries, source } = climbing({
    creature,
    night,
    room,
    spot,
    home: homeBy(groundIn(setting, { tall: HER_HEIGHT }), spot),
    climbedFor,
    sinceDusk,
    isBack: climbedFor < sinceDusk,
  });
  return shown(quads, soundingAt(cries, scene, source));
}

/** What of her is in the room she is in by then. */
function aboutIn(scene: NightScene): Happening {
  const { creature, night, stays, sinceDusk, settingOf } = scene;
  const stay = stayAt(stays, sinceDusk);
  const setting = settingOf(stay.room);
  if (setting === null) return NOTHING;
  const round = jarrensNight(creature, night, stays).roundOf(stay, setting);
  const { mark, pose } = heldAt(round, sinceDusk);
  const place = standing(mark);
  const { room } = setting;
  const gape = SPEAKS_WIDE * mouthAt(sayingsIn(round), sinceDusk);
  return shown(
    figured({ room, placeOf: () => place }, posed(pose, { gape })),
    soundingAt(
      round.flatMap(({ cries }) => cries),
      scene,
      [mark.u, 0.1, mark.v],
    ),
  );
}

/** The ticks she has left by then, in every room there is to be seen. */
function tickedOff(scene: NightScene): Quad[] {
  const { creature, night, stays, sinceDusk, settingOf } = scene;
  const { roundOf } = jarrensNight(creature, night, stays);
  return stays
    .filter(({ from }) => from < sinceDusk)
    .flatMap((stay) => {
      const setting = settingOf(stay.room);
      return setting === null ? [] : ticksBy(roundOf(stay, setting), sinceDusk);
    });
}

/**
 * Jarren, who is kept waiting: whatever does not open, answer or hurry up by
 * the time she has tapped her patience away is kicked, and has her tick on it
 * until dawn.
 */
export const jarren: CreatureAct = (scene) => {
  const { creature, climbedFor } = scene;
  if (climbedFor <= 0) return NOTHING;
  const { quads, sounds } =
    climbedFor < creature.climbTakes ? climbedIn(scene) : aboutIn(scene);
  return shown([...quads, ...tickedOff(scene)], sounds);
};
