import { ramp, smooth } from '@/scene/shared/lib/ease';

import type { Cried } from '../../../scene';
import {
  type Bearing,
  HER_PIXEL,
  poseBetween,
  posed,
  STOOD,
  TRAINER_DEEP,
} from '../../figure';

/** How far before her whatever she kicks is, in room sides. */
export const KICK_REACH = 0.125;

/** How many pixels short of it her foot stops, which nobody sees. */
const SHORT = 9;

/** How far to the sheet's right of the middle of her feet the middle of her tick lands, and how far over her sole it is, in pixels. */
const TICK_ALONG = 128;
const TICK_UP = 106;

/** The same aside, in room sides. */
export const KICK_ASIDE = TICK_ALONG * HER_PIXEL;

/** The seconds into a kick at which its foot is back, is on what it kicks, comes off that and is down again, and the kick is over. */
const SWUNG_BACK = 0.62;
export const KICK_LANDS = 0.8;
const COMES_OFF = 1.3;
const DOWN = 1.8;
export const KICK_TAKES = 2.7;

/** Her foot flat against what is before her, the middle of the tick on it so `high`, in room sides. */
export const atKick = (high: number): Bearing =>
  posed(STOOD, {
    rightAlong: -150,
    rightUp: high / HER_PIXEL - TICK_UP,
    rightAhead: KICK_REACH / HER_PIXEL - TRAINER_DEEP - SHORT,
    rightTip: -0.35,
    hipsAhead: -44,
    hipsUp: 18,
    bow: -0.2,
    lean: -0.1,
    nod: 0.22,
    gape: 1,
    brow: 44,
    fly: 46,
  });

/** Her foot back behind her, the whole of her drawn up after it. */
const WOUND = posed(STOOD, {
  rightAlong: -110,
  rightUp: 120,
  rightAhead: -215,
  rightTip: 0.5,
  hipsAhead: 30,
  hipsUp: 8,
  bow: 0.22,
  twist: 0.26,
  turn: -0.26,
  nod: -0.1,
  brow: 50,
  swing: 40,
});

/** Her hair tossed back, and her chin up: that is that. */
const TOSSED: Partial<Bearing> = {
  nod: -0.3,
  tilt: 0.14,
  lids: 1,
  swing: -130,
  fly: 40,
  stretch: 26,
};

/** How she is `into` a kick so `high`, in seconds. */
export function kicking(into: number, high: number): Bearing {
  const struck = atKick(high);
  const trembles =
    into > KICK_LANDS
      ? Math.exp(-7 * (into - KICK_LANDS)) * Math.sin(48 * (into - KICK_LANDS))
      : 0;
  const wound = poseBetween(STOOD, WOUND, smooth(ramp(into, 0, SWUNG_BACK)));
  const flung = ramp(into, SWUNG_BACK + 0.04, KICK_LANDS) ** 2;
  const back = smooth(ramp(into, COMES_OFF, DOWN));
  const pose = poseBetween(poseBetween(wound, struck, flung), STOOD, back);
  const tossed = Math.sin(Math.PI * ramp(into, DOWN - 0.1, KICK_TAKES)) ** 2;
  const shaken: Partial<Bearing> = {
    hipsAhead: 10 * trembles,
    swing: 60 * trembles,
    nod: 0.1 * trembles,
  };
  return posed(
    pose,
    shaken,
    Object.fromEntries(
      Object.entries(TOSSED).map(([part, by]) => [part, by * tossed]),
    ),
  );
}

/** What is heard of a kick begun at second `at` of something that answers with `cue`, which is less the softer a foot is put to it. */
export const kickHeard = (
  at: number,
  [cue, loudness]: readonly [Cried[0], number],
): Cried[] => [
  ['huff', at + SWUNG_BACK - 0.05, 0.75],
  [cue, at + KICK_LANDS, loudness],
  ['slap', at + DOWN, 0.4],
  ['tut', at + DOWN + 0.3, 0.4],
];
