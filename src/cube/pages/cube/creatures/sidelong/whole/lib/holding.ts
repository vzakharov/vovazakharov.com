import type { Manner } from '../../acts';
import type { Footed, Frame, Reach } from '../../figure';
import type { Upright } from '../../night';
import type { Dash } from '../../surfaces';

/** It as it is put together at an instant: its ground, its feet, and how it holds itself over them. */
export type Stood = Footed & { ground: Frame; holding: Manner };

/** What it is told by on its way. */
type Going = Upright & ReturnType<Dash['at']>;

/** Running: low, crown down and out before it, the string's ends laid back; frozen, it is up and feels the air with them. */
function scurrying({ going, stillness, steps }: Going, t: number): Manner {
  const runs = going * (1 - stillness);
  const swing = Math.sin(2 * Math.PI * steps);
  const twitch = stillness * Math.sin(t * 13) * Math.sin(t * 3.1);
  const feels = (way: 1 | -1): Reach => ({
    target: [
      way === 1 ? 1000 : 240,
      900 + 70 * swing * way,
      150 + 80 * swing * way,
    ],
    by: 0.8 * runs,
  });
  return {
    raisedBy: -0.012 * runs + 0.004 * stillness,
    rolledBy: -0.34 * runs + 0.03 * runs * swing + 0.05 * stillness,
    twistedBy: 0.07 * runs * Math.cos(2 * Math.PI * steps),
    flutter: 0.3 * runs * swing + 0.5 * twitch,
    faceTurn: 0.5 * stillness * Math.sin(t * 2.3) + 0.2 * twitch,
    right: feels(1),
    left: feels(-1),
  };
}

/** Its head up, with a swing. */
function strutting({ going, steps }: Going): Manner {
  const swing = Math.sin(2 * Math.PI * steps);
  return {
    neck: 1,
    undone: 1,
    grinning: 1,
    faceTurn: 0.35 * going * Math.sin(steps),
    raisedBy: going * 0.007 * Math.cos(4 * Math.PI * steps),
    rolledBy: going * 0.045 * swing,
    twistedBy: going * 0.05 * Math.cos(2 * Math.PI * steps),
    flutter: going * 0.12 * Math.sin(2 * Math.PI * steps - 0.8),
    right: {
      target: [1010 + 40 * swing, 790, 170 + 70 * swing],
      by: 0.8 * going,
    },
    left: { target: [230, 1060, 110 - 90 * swing], by: 0.7 * going },
  };
}

/** How it holds itself on its way, `t` seconds into that. */
export const onItsWay = (going: Going, t: number): Manner =>
  going.isUp ? strutting(going) : scurrying(going, t);
