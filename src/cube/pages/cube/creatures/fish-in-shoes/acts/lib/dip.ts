import { smoothstep } from '@/scene/shared/lib/ease';

import type { Vec3 } from '@/cube/entities/world';

import { type Gesture, gestured, swayed, upAndBack } from '../../figure';
import { soleAt } from './being';
import { AT_BOW, atBow, footOn, PUT_AHEAD } from './bows';
import type { Act } from './dry';

/** The seconds at which its foot is out of its shoe, its toe in the air, and that tried. */
export const TOE_TRIES = { out: 5.2, tries: 7.6, tried: 13 };

/** Where its bare foot tries the air, from where that stands. */
const IN_AIR: Vec3 = [150, 92, -34];

const WATCHING: Gesture = {
  hips: [-26, 0, 10],
  lean: [0.16, 0.06, 0],
  spine: [-0.1, 0.15, 0.1],
  eyes: [0.9, 0.9, -0.7],
};

/** Its front shoe undone and its foot out of that, tried in the air: all of it as far as what it makes of that. */
export const trying: Act = (being, at, t) => {
  const { out, tries, tried } = TOE_TRIES;
  const undone = atBow(being, 'front', { opens: 0, ties: Infinity }, t);
  const watches = smoothstep(out, tries, t);
  const dabs = upAndBack(t, tries, tried, 0.8) * Math.sin(3.4 * (t - tries));
  const foot = footOn(
    at,
    'front',
    [
      [0, [0, 0, 0]],
      [1.3, [PUT_AHEAD, 0, 0]],
      [out, [PUT_AHEAD, 0, 0]],
      [out + 0.9, [PUT_AHEAD - 14, 78, 0], 0.5],
      [tries, IN_AIR, -0.35],
    ],
    t,
  );
  const [x, y, z] = foot.at;
  return {
    ...undone,
    holds: swayed(gestured(undone.holds, [watches, WATCHING]), {
      hips: [0, 0, 8 * watches],
    }),
    feet: {
      ...undone.feet,
      front: {
        ...foot,
        at: [x, y + 0.008 * dabs, z],
        hangs: foot.hangs + 0.25 * dabs,
      },
    },
    left: {
      ...undone.left,
      front: t < out ? null : soleAt(at, 'front', [PUT_AHEAD, 0, 0]),
    },
    toes: watches * (0.5 + 0.5 * dabs),
  };
};

/** When in a `dip` the air is found not to do, its foot is back in its shoe, and the bow on that is tied. */
const PUTS_BACK = { shivers: 13.4, from: 16.6, in: 18.8, ties: 19.2 };

const SHIVERING: Gesture = {
  eyes: [0.08, 0, 0],
  mouth: [0, 0, 0.9],
  spine: [0, 0, 0.3],
  hips: [-30, -10, 10],
};

/** A toe in the air of a room, which will not do. */
export const dip: Act = (being, at, t) => {
  const { shivers, from, in: back, ties } = PUTS_BACK;
  if (t < shivers) return trying(being, at, t);
  const tried = trying(being, at, t);
  const shakes = upAndBack(t, shivers, from, 0.5);
  const isOn = t >= back;
  const tying = atBow(being, 'front', { opens: -Infinity, ties }, t);
  const gives = smoothstep(from, back, t);
  const stance = isOn
    ? tying.holds
    : gestured(
        swayed(gestured(tried.holds, [shakes, SHIVERING]), {
          lean: [0, 0.05 * shakes * Math.sin(38 * t), 0],
          spine: [0, 0.3 * shakes * Math.sin(31 * t), 0],
        }),
        [gives, being.holds],
      );
  return {
    ...tying,
    holds: stance,
    feet: {
      ...being.feet,
      front: footOn(
        at,
        'front',
        [
          [shivers, IN_AIR, -0.35],
          [from - 1.6, [96, 118, -30], 0.3],
          [from, [96, 118, -30], 0.3],
          [back - 0.5, [PUT_AHEAD - 10, 70, 0], 0.4],
          [back, [PUT_AHEAD, 0, 0]],
          [ties + AT_BOW, [PUT_AHEAD, 0, 0]],
          [ties + AT_BOW + 1.4, [0, 0, 0]],
        ],
        t,
      ),
    },
    left: {
      front: isOn ? null : soleAt(at, 'front', [PUT_AHEAD, 0, 0]),
      back: null,
    },
    toes: isOn ? 0 : tried.toes * (1 - shakes),
  };
};
