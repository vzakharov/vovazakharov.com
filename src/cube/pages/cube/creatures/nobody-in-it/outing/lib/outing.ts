import { minus, times } from '@/cube/entities/world';
import type { Stay } from '@/cube/features/creatures';

import { atHome, type NightScene } from '../../../scene';
import { allLeft, type Posture, postureAt } from '../../acts';
import { type Round, stallSpotIn } from '../../night';
import type { Followed } from './hairs';
import { onPan, type WayOut } from './out-of-stall';

/** The way it gets out of its sheet, or back in, in a stay of the night of `scene`: null in one with neither, and where that is too far off to be drawn. */
export function wayOutIn(
  scene: NightScene,
  { enters, leaves }: Stay,
): WayOut | null {
  const home = enters === null || leaves === null ? atHome(scene) : null;
  if (home === null) return null;
  const { setting, spot, fitted } = home;
  const { pan } = fitted;
  const ends = stallSpotIn(setting);
  return ends === null ? null : { spot, pan, outside: ends };
}

/** How it is `before` seconds ahead of its coming into a room, which it came into as it goes on from there. */
function comingIn(now: Posture, after: Posture): Posture {
  const stands = minus(times(now.held.stands, 2), after.held.stands);
  return { ...after, held: { ...after.held, stands } };
}

/**
 * A stay of a night that `lasts` so many seconds as its hairs go by it: at any
 * second of that, and a while before, which was in another room or on the pan.
 */
export function followedIn(
  { enters, leaves }: Stay,
  round: Round,
  { creature }: NightScene,
  lasts: number,
  wayOut: WayOut | null,
): Followed {
  const { lines, climbTakes } = creature;
  const [first, last] = [round.course[0], round.course.at(-1)];
  if (first === undefined || last === undefined) {
    throw new Error('A stay with nothing to it');
  }
  const { from } = first;
  const { to } = last;
  const climbed = (t: number, clock: number): Posture => {
    if (wayOut === null) throw new Error('A climb out of a room not there');
    return onPan(Math.max(0, t), clock, wayOut);
  };
  return {
    lines,
    during: { from, to },
    left: allLeft(round),
    postureAt: (t) => {
      if (t < from) {
        return enters === null
          ? climbed(Math.min(t, climbTakes), t)
          : comingIn(
              postureAt(round, lines, from),
              postureAt(round, lines, 2 * from - t),
            );
      }
      if (t > to && leaves === null) return climbed(lasts - t, t);
      return postureAt(round, lines, Math.min(t, to));
    },
  };
}
