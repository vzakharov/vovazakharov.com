import { lerp, ramp, smooth } from '@/scene/shared/lib/ease';

import type { Loud } from '@/sound/shared/signal';

import type { RoomCue } from '@/cube/shared/lib/acoustics';
import type { Vec3 } from '@/cube/entities/world';

import type { Reach } from './body';
import type { Held } from './ground';
import type { Bearing } from './head';
import type { Doing } from './night';

/** How it holds itself: what differs from standing there as it is drawn. */
export type Manner = Partial<
  Held &
    Bearing & {
      left: Reach;
      right: Reach;
      undone: number;
      flutter: number;
      breath: number;
    }
>;

/** A sound of a doing: its cue, how loud, and how many seconds into it it starts. */
export type Noise = Loud & { as: RoomCue; comesAt: number };

/** An instant of a doing: seconds into it, how many it lasts, and its chance of `[0, 1)`. */
type Instant = { secondsIn: number; secondsLong: number; itsChance: number };

/** 0 before `from` and past `to`, 1 between them, `edge` seconds from one to the other. */
const held = (t: number, from: number, to: number, edge = 1): number =>
  Math.min(smooth(ramp(t, from, from + edge)), smooth(ramp(t, to, to - edge)));

const wave = (t: number, every: number): number =>
  Math.sin((2 * Math.PI * t) / every);

/** The knot, as each of its two short legs takes hold of it. */
const AT_KNOT = { left: [528, 176, 130], right: [612, 190, 130] } as const;

/** Its head going slowly about, never quite the same way twice. */
const wandering = (t: number): number =>
  0.6 * wave(t, 11.3) + 0.4 * wave(t, 6.1);

/** How far it leans back on the wall, in radians, to have its face to the room and no less upright. */
const LEANS_BACK = 1.15;

/** Upright on the wall, leaning back on it, the whole room before it. */
const gaze = ({
  secondsIn: t,
  secondsLong: lasts,
  itsChance: chance,
}: Instant): Manner => {
  const on = held(t, 0.3, lasts - 0.3, 1.5);
  return {
    bowedBy: -LEANS_BACK * held(t, 1.5, lasts - 1.5, 3),
    faceTurn: on * 0.55 * wandering(t + 20 * chance),
    glancing: on * wave(t, 7.7),
    grinning: on * (0.7 + 0.3 * wave(t, 5)),
    // A foot to its chin, as one does.
    left: { target: [640, 610, 190], by: 0.85 * held(t, 2, lasts - 1.5, 1.4) },
  };
};

/** Beating the clock's seconds with a foot, its eyes on the hands. */
const tap = ({ secondsIn: t, secondsLong: lasts }: Instant): Manner => {
  const on = held(t, 0.5, lasts - 0.5, 1.2);
  const beat = Math.max(0, Math.cos(2 * Math.PI * t)) ** 6;
  return {
    bowedBy: -0.45 * on,
    faceTurn: -0.25 * on,
    glancing: 0.6 * on,
    nodding: 0.07 * on * beat,
    right: { target: [980, 960 + 90 * beat, 170], by: on },
    raisedBy: -0.004 * on * beat,
  };
};

/** Asleep on its feet, `back` against the wall or sunk forward, the sack filling and falling; it wakes with a start. */
const dozing =
  (back: number) =>
  ({ secondsIn: t, secondsLong: lasts }: Instant): Manner => {
    const on = held(t, 0.5, lasts - 1.2, 2.5);
    const woken = held(t, lasts - 1.1, lasts, 0.25);
    return {
      closed: held(t, 1, lasts - 1.1, 0.8),
      breath: 0.035 * on * wave(t, 4.6),
      raisedBy: -0.022 * on + 0.014 * woken,
      bowedBy: back * on,
      nodding: 0.22 * on + 0.03 * on * wave(t, 4.6),
      flutter: 0.1 * on * wave(t + 0.6, 4.6) + 0.4 * woken * wave(t, 0.3),
    };
  };

/** How far over it leans before the mirrors, each time farther than the last, and when, as shares of its stay. */
const LEANS = [
  { from: 0.08, to: 0.27, by: 0.42 },
  { from: 0.31, to: 0.52, by: 0.75 },
  { from: 0.57, to: 0.9, by: 1.2 },
] as const;

/** Up on its toes before the mirrors, leaning over until what looks back is upright, and it falls off its feet. */
const mirror = ({ secondsIn: t, secondsLong: lasts }: Instant): Manner => {
  const last = LEANS[2].to * lasts;
  const up = Math.min(
    smooth(ramp(t, 0.5, 2)),
    1 - smooth(ramp(t, last - 0.3, last + 0.2)),
  );
  // Each has been let go before the next begins, so the farthest is the one there is.
  const roll = Math.max(
    ...LEANS.map(({ from, to, by }) => {
      const [starts, ends] = [from * lasts, to * lasts];
      // It is let down slowly but for the last time, when it goes over.
      const back = to === LEANS[2].to ? 0.45 : 1.8;
      return (
        by *
        Math.min(
          smooth(ramp(t, starts, starts + 2.6)),
          smooth(ramp(t, ends, ends - back)),
        )
      );
    }),
  );
  const tottering = held(t, last - 3.2, last, 0.8);
  const over = held(t, last - 0.1, last + 1.6, 0.4);
  return {
    raisedBy: 0.1 * up - 0.03 * over,
    rolledBy: roll + 0.07 * tottering * wave(t, 0.7) - 0.2 * over,
    sidewaysBy: 0.055 * Math.sin(roll),
    glancing: 0.5 * up * wave(t, 6),
    grinning: smooth(ramp(roll, 0.6, 1.1)),
    // It greets whoever that is in there.
    right: {
      target: [1010, 640 + 90 * wave(t, 0.9), 150],
      by: held(t, (last + LEANS[2].from * lasts) / 2 - 1, last - 3, 0.7),
    },
    left: {
      target: [150, 760 + 70 * wave(t, 0.5), 60],
      by: Math.max(tottering, over),
    },
    flutter: 0.5 * over * wave(t, 0.4),
  };
};

/** When it knocks at the shut stall, as seconds into its stay. */
const KNOCKS = (lasts: number) => [2, 2.5, 3, lasts - 5, lasts - 4.5];

/** Knocks at the one stall that is shut, bends down to look under its door, and knocks again. */
const shutDoor = ({ secondsIn: t, secondsLong: lasts }: Instant): Manner => {
  const near = Math.max(held(t, 0.6, 4.4), held(t, lasts - 6.6, lasts - 3));
  const down = held(t, 5, lasts - 7, 1.8);
  const rap = Math.max(
    0,
    ...KNOCKS(lasts).map((at) => 1 - Math.abs(t - at) / 0.2),
  );
  const waits = held(t, lasts - 3.2, lasts - 0.4, 0.8);
  return {
    forwardsBy: 0.016 * near,
    left: { target: [330, 830, 420 + 210 * rap], by: near },
    bowedBy: 0.08 * near + 1.12 * down,
    raisedBy: -0.02 * down,
    faceTurn: 0.5 * down * wave(t, 5.3) + 0.4 * waits,
    glancing: down * wave(t, 3.1),
    nodding: -0.15 * waits,
  };
};

/** Pays court to the mop, whose hair is as its own: bows, offers a foot, and waits for an answer. */
const mop = ({
  secondsIn: t,
  secondsLong: lasts,
  itsChance: chance,
}: Instant): Manner => {
  const bows = held(t, 1, 5, 1.2) + held(t, 6, 9, 1);
  const offers = held(t, 9.5, lasts * 0.72, 1.2);
  const dances = chance < 0.5 ? held(t, 11, lasts * 0.72, 1) : 0;
  const slighted = held(t, lasts * 0.74, lasts - 0.3, 1.6);
  return {
    bowedBy: 0.42 * bows + 0.3 * slighted,
    right: { target: [980, 760 + 40 * wave(t, 2), 330], by: offers },
    left: { target: [230, 690 - 90 * wave(t, 1.3), 160], by: dances },
    raisedBy:
      dances * 0.014 * Math.abs(wave(t, 2.6)) - 0.012 * slighted - 0.01 * bows,
    twistedBy: 0.3 * dances * wave(t, 2.6),
    rolledBy: 0.14 * dances * wave(t, 2.6) - 0.1 * slighted,
    flutter: 0.35 * dances * wave(t, 0.65),
    faceTurn: -0.3 * slighted,
  };
};

/** The tugs it gives the knot, as shares of a stay, and the last of them. */
const TUGS = [0.2, 0.33, 0.46, 0.58] as const;

/** Both short legs up at the knot, heaving, `by` of the way there. */
const tugging = (t: number, lasts: number, by: number): Manner => {
  const heave = Math.max(
    ...TUGS.map((at) => held(t, at * lasts, at * lasts + 1.7, 0.6)),
  );
  const strain = heave * by;
  const reach = (hand: Vec3, way: 1 | -1): Reach => ({
    target: [hand[0] + way * 40 * strain, hand[1] - 46 * strain, hand[2]],
    by,
  });
  return {
    left: reach(AT_KNOT.left, -1),
    right: reach(AT_KNOT.right, 1),
    raisedBy: -0.016 * by + 0.02 * strain,
    breath: -0.035 * strain,
    flutter: strain * 0.25 * wave(t, 0.23),
    rolledBy: 0.035 * strain * wave(t, 0.31),
    nodding: 0.12 * strain,
  };
};

/** When the knot slips from its hold, as a share of a try. */
const SLIPS = 0.7;

/** Tries the knot; it slips, and it sits down hard and sulks. */
const knot = ({ secondsIn: t, secondsLong: lasts }: Instant): Manner => {
  const slips = SLIPS * lasts;
  const by = Math.min(
    smooth(ramp(t, 0.6, 2.6)),
    1 - smooth(ramp(t, slips, slips + 0.35)),
  );
  const sits = held(t, slips, lasts - 0.4, 0.5);
  const tugs = tugging(t, lasts, by);
  return {
    ...tugs,
    raisedBy: (tugs.raisedBy ?? 0) - 0.036 * sits,
    bowedBy: 0.28 * held(t, slips + 0.8, lasts - 0.6, 1.6),
    closed: held(t, slips + 1.5, lasts - 1.5, 0.6),
    grinning: -sits,
  };
};

/** When the knot gives, and the neck has gone up, as shares of the undoing. */
const GIVES = 0.66;

/** The knot gives: the sack falls open round its shoulders, and up comes its head. */
const undo = ({ secondsIn: t, secondsLong: lasts }: Instant): Manner => {
  const gives = GIVES * lasts;
  const by = Math.min(
    smooth(ramp(t, 0.6, 2.6)),
    1 - smooth(ramp(t, gives, gives + 0.8)),
  );
  const neck = smooth(ramp(t, gives + 0.5, gives + 4));
  const flung = held(t, gives + 0.8, lasts - 1, 1);
  const tugs = tugging(t, lasts, by);
  return {
    ...tugs,
    ...(t > gives + 0.8
      ? {
          left: { target: [180, 780, 130], by: 0.8 * flung },
          right: { target: [960, 700, 130], by: 0.8 * flung },
        }
      : {}),
    undone: smooth(ramp(t, gives, gives + 1.6)),
    neck,
    raisedBy:
      (tugs.raisedBy ?? 0) + 0.03 * neck * held(t, gives, lasts - 0.2, 1),
    faceTurn: 0.9 * held(t, gives + 4, lasts, 0.8) * wave(t - gives - 4, 5),
    grinning: neck,
  };
};

/** When it looks round, as shares of its time before them. */
const ROUND = [0.16, 0.52, 0.84] as const;

/** Its head on straight, before the mirrors: from this side, from that, a foot over what grows on top, and now and then right round to the room, to see whether that has seen. */
const admire = ({ secondsIn: t, secondsLong: lasts }: Instant): Manner => {
  const on = held(t, 0.5, lasts - 0.5, 1.5);
  const round = Math.max(
    ...ROUND.map((at) => held(t, at * lasts, at * lasts + 7, 1.1)),
  );
  return {
    neck: 1,
    undone: 1,
    raisedBy: on * (0.045 + 0.006 * wave(t, 3.7)),
    faceTurn: on * lerp(0.75 * wandering(t), -1.9 - 0.15 * wave(t, 4), round),
    glancing: -on * wandering(t + 1),
    nodding: 0.16 * on * wave(t, 8.3),
    grinning: 1,
    right: {
      target: [690 + 40 * wave(t, 1.6), 150, 130],
      by: held(t, 0.3 * lasts, 0.5 * lasts, 1.2),
    },
    left: {
      target: [200, 640 + 80 * wave(t, 0.9), 200],
      by: held(t, 0.6 * lasts, 0.8 * lasts, 1),
    },
  };
};

/** When it begins to pull the sack to, as a share of the tying. */
const DRAWN = 0.36;

/** In goes the head again,and the ends of the sack are pulled together over it. */
const retie = ({ secondsIn: t, secondsLong: lasts }: Instant): Manner => {
  const tied = 0.62 * lasts;
  const by = held(t, 0.3 * lasts, lasts - 0.6, 1.6);
  return {
    neck: 1 - smooth(ramp(t, 1.5, 0.4 * lasts)),
    undone: 1 - smooth(ramp(t, DRAWN * lasts, tied)),
    left: { target: AT_KNOT.left, by },
    right: { target: AT_KNOT.right, by },
    flutter: 0.2 * held(t, tied, lasts - 0.5, 0.5) * wave(t, 0.35),
    raisedBy: -0.012 * by,
    grinning: 1 - ramp(t, lasts - 1, lasts),
  };
};

const linger = ({ secondsIn: t, secondsLong: lasts }: Instant): Manner => ({
  faceTurn: 0.3 * held(t, 0, lasts) * wave(t, 6),
});

const DOINGS: Readonly<Record<Doing, (instant: Instant) => Manner>> = {
  gaze,
  tap,
  doze: dozing(-LEANS_BACK),
  drowse: dozing(0.16),
  mirror,
  'shut-door': shutDoor,
  mop,
  knot,
  undo,
  admire,
  retie,
  linger,
};

export const mannerOf = (doing: Doing, instant: Instant): Manner =>
  DOINGS[doing](instant);

/** Tugs at the sack are heard, and so is what comes of them. */
const tugged = (lasts: number): Noise[] =>
  TUGS.map((at) => ({ as: 'rustle', loudness: 0.22, comesAt: at * lasts }));

/** What is heard of the doings that are, `lasts` seconds long. */
const NOISES: Readonly<Partial<Record<Doing, (lasts: number) => Noise[]>>> = {
  mirror: (lasts) => {
    const falls = LEANS[2].to * lasts;
    return [
      { as: 'scrape', loudness: 0.25, comesAt: falls - 0.4 },
      { as: 'thud', loudness: 0.3, comesAt: falls + 0.1 },
    ];
  },
  'shut-door': (lasts) =>
    KNOCKS(lasts).map((comesAt) => ({ as: 'knock', loudness: 0.35, comesAt })),
  knot: (lasts) => [
    ...tugged(lasts),
    { as: 'thud', loudness: 0.3, comesAt: SLIPS * lasts + 0.3 },
  ],
  undo: (lasts) => [
    ...tugged(lasts),
    { as: 'pop', loudness: 0.4, comesAt: GIVES * lasts },
    { as: 'creak', loudness: 0.25, comesAt: lerp(GIVES, 1, 0.1) * lasts },
  ],
  retie: (lasts) => [
    { as: 'rustle', loudness: 0.25, comesAt: DRAWN * lasts },
    { as: 'rustle', loudness: 0.25, comesAt: 0.55 * lasts },
  ],
};

export const noisesOf = (doing: Doing, lasts: number): Noise[] =>
  NOISES[doing]?.(lasts) ?? [];
