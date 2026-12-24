import type { Seeded } from '@/kernel/shared/typings';

import { clamp01, lerp, ramp, smooth } from '@/scene/shared/lib/ease';
import type { Scaling } from '@/scene/shared/lib/plane';

import {
  type Being,
  CLEANS_FOR,
  POSES_FOR,
} from '@/cube/shared/backend-protocol';
import { shortTurn } from '@/cube/shared/lib/turn';
import {
  type InRoomOf,
  plus,
  type Quad,
  type Room,
  times,
  UP,
  type Vec3,
} from '@/cube/entities/world';

import {
  type Afoot,
  type Arm,
  bodyOf,
  DUMMY,
  type Faced,
  GROWN,
  type Joints,
  type Leg,
  type Stance,
  strideOf,
} from '../../figure';
import { bar, between, puff, yawTo } from '../../solid';
import { type OnStand, standPlate } from '../../staging';
import { type Bared, bared, MOUTH_UP } from './bared';
import { charred } from './char';
import {
  brightness,
  type Burning,
  catching,
  DROWNED,
  drowning,
  flames,
  hissing,
} from './fire';

/** One being out of all of them: what it is up to, and the seed of what is its alone. */
export type Individual = Being & Seeded;

/** What a body is up to, if it is a being. */
export type WithBeing = { being?: Individual | undefined };

/** Another body in the rooms, a player's or a being's, as it is at an instant. */
export type Someone = Faced &
  Scaling &
  Afoot &
  WithBeing & {
    /** What it keeps its head turned on, in its room's frame. */
    watches: Vec3 | null;
    /** How the mannequin it is about to be stands, on a being that is back where it was lit. */
    poses?: OnStand | null;
  };

/** How long the body burns before its upper half is all soot, in seconds. */
const CHARS = 25;
/** How far round an avenger's head goes: farther than a neck does. */
const TURNS = 2.6;
/**
 * How near its prey a lunging body's mouth starts to open and is wide open,
 * and its head starts off its shoulders and is in its prey's eyes, in room
 * sides.
 */
const LUNGE = { opens: 0.42, open: 0.28, throws: 0.3, there: 0.18 } as const;
/** How thick the neck drawn out after a thrown head is, in body heights. */
const NECK = 0.045;
const SINEW = { stuff: 'fabric', tint: 0x05_05_05 } as const;

/** Arms thrown about overhead, each at its own beat. */
const flung = (side: number, seconds: number): Arm => ({
  armSwing: 2.75 + 0.55 * Math.sin(9.1 * seconds + 2 * side),
  splayed: 0.42 + 0.4 * Math.sin(7.3 * seconds + 1.3 + 2.4 * side),
});

/** An arm `share` of the way from one hold to another; one that points is raised to it from hanging. */
const mixed = (from: Arm, to: Arm, share: number): Arm =>
  'toward' in from || 'toward' in to
    ? { ...to, ...('toward' in to && { raised: share }) }
    : {
        armSwing: lerp(from.armSwing, to.armSwing, share),
        splayed: lerp(from.splayed, to.splayed, share),
      };

/** How far `someone`'s head is turned to keep on what it watches. */
function watching({ feet, yaw, watches }: Someone): number {
  if (watches === null) return 0;
  const turn = shortTurn(yawTo(feet, watches) - yaw);
  return Math.min(TURNS, Math.max(-TURNS, turn));
}

/** How near `someone` `age` seconds into its lunge is to its prey, or would be to one it cannot see. */
const nearness = ({ feet, watches }: Someone, age: number): number =>
  watches === null
    ? lerp(LUNGE.opens, LUNGE.there, ramp(age, 0.4, 2.4))
    : Math.hypot(watches[0] - feet[0], watches[2] - feet[2]);

/**
 * What a state makes of `someone`'s `stride` at `seconds` on the clock, `age`
 * of them into it.
 */
type Holding = (
  someone: Someone,
  stride: ReturnType<typeof strideOf>,
  seconds: number,
  age: number,
) => Partial<Stance>;

const bothFlung = (seconds: number) =>
  [flung(0, seconds), flung(1, seconds)] as const;

/** How one that burns and gets nowhere stamps: the pace its knees come up as at, and its steps a second. */
const STAMPS = { swiftness: 0.6, beat: 4.6 } as const;

/** How much `someone` burning is getting nowhere, 0 at a run to 1. */
const stuck = ({ going }: Someone): number =>
  1 - smooth(ramp(going.swiftness, 0.1, 0.4));

/** How far round from the way it faces a burning body that gets nowhere throws itself, radians. */
const writhing = (someone: Someone, seconds: number): number =>
  stuck(someone) *
  (1.1 * Math.sin(2.3 * seconds) + 0.5 * Math.sin(5.9 * seconds + 1));

// Its legs walk; nothing above them moves with them.
const stalking: Holding = (someone) => {
  const stiff: Arm = { armSwing: -0.05, splayed: 0.03 };
  return {
    arms: [stiff, stiff],
    headTurn: watching(someone),
    headTilt: 0.3,
    bowed: 0.1,
  };
};

const HOLDS: Readonly<Record<Being['state'], Holding>> = {
  lit: (someone, { legs, lift, bowed }, seconds) => {
    const { swiftness, beat } = STAMPS;
    const stamped = strideOf({ footfalls: beat * seconds, swiftness });
    const share = stuck(someone);
    const leg = (side: 0 | 1): Leg => ({
      thigh: lerp(legs[side].thigh, stamped.legs[side].thigh, share),
      shinBack: lerp(legs[side].shinBack, stamped.legs[side].shinBack, share),
    });
    return {
      arms: bothFlung(seconds),
      legs: [leg(0), leg(1)],
      lift: lerp(lift, stamped.lift, share),
      headTurn: 0.5 * Math.sin(5.3 * seconds),
      headBack: 0.3 + 0.2 * Math.sin(8 * seconds),
      bowed: bowed + 0.22 * share * Math.sin(3.7 * seconds),
    };
  },
  doused: (_, stride, seconds, age) => {
    const calms = smooth(ramp(age, 0.8, DROWNED * 0.6));
    const shivers = (1 - calms) * 0.06 + 0.012;
    const still: Arm = { armSwing: 0.04, splayed: 0.1 };
    const lowers = smooth(ramp(age, DROWNED, DROWNED + 2.5));
    const [left, right] = bothFlung(seconds);
    return {
      arms: [mixed(left, still, calms), mixed(right, still, calms)],
      headTurn: shivers * Math.sin(41 * seconds),
      headBack: lerp(0.45 * calms, -0.5, lowers),
      bowed: stride.bowed + shivers * Math.sin(37 * seconds) + 0.12 * lowers,
    };
  },
  hunting: stalking,
  homing: stalking,
  lunging: (someone, _, __, age) => {
    const reaches = smooth(ramp(age, 0.05, 0.4));
    const { watches, feet, scale } = someone;
    const near = nearness(someone, age);
    // Slow to leave the shoulders, then all at once.
    const share = ramp(near, LUNGE.throws, LUNGE.there) ** 2;
    const grasp = (side: number): Arm => ({
      armSwing: lerp(-0.05, 1.5 + 0.1 * side, reaches),
      splayed: lerp(0.03, 0.16 - 0.1 * side, reaches),
    });
    const lunge = {
      arms: [grasp(0), grasp(1)],
      headTurn: watching(someone),
      headTilt: lerp(0.3, -0.42, smooth(ramp(age, 0, 0.3))) * (1 - 0.6 * share),
      headBack: -0.1,
      bowed: lerp(0.1, 0.3, reaches),
    } as const;
    if (watches === null) return lunge;
    const rises = watches[1] - feet[1] - 0.9 * GROWN * scale;
    return {
      ...lunge,
      headBack: lerp(lunge.headBack, Math.atan2(rises, near), share),
      thrown: { at: watches, up: MOUTH_UP, share },
    };
  },
};

/** How `someone` holds itself, `age` seconds into its state. */
function stanceOf(someone: Someone, seconds: number, age: number): Stance {
  const { being, going } = someone;
  const stride = strideOf(going);
  if (being === undefined) {
    return {
      ...stride,
      headTurn: 0.04 * Math.sin(seconds),
      bowed: stride.bowed + 0.01 * Math.sin(seconds * 2),
    };
  }
  return {
    ...stride,
    ...HOLDS[being.state](someone, stride, seconds, age),
  };
}

const still = ({ thigh, shinBack }: Leg, share: number): Leg => ({
  thigh: lerp(thigh, 0, share),
  shinBack: lerp(shinBack, 0, share),
});

/** `from` eased `share` of the way into a mannequin's stance, `to`. */
function eased(from: Stance, to: Stance, share: number): Stance {
  if (share === 1) return to;
  const {
    arms,
    legs,
    headTurn,
    headTilt = 0,
    headBack = 0,
    bowed,
    lift,
  } = from;
  return {
    arms: [
      mixed(arms[0], to.arms[0], share),
      mixed(arms[1], to.arms[1], share),
    ],
    ...(legs && { legs: [still(legs[0], share), still(legs[1], share)] }),
    headTurn: lerp(headTurn, to.headTurn, share),
    headTilt: lerp(headTilt, 0, share),
    headBack: lerp(headBack, 0, share),
    bowed: lerp(bowed, to.bowed, share),
    lift: lerp(lift ?? 0, 0, share),
  };
}

/** How `someone` stands `age` seconds into its state: where, which way, how, and on how much of its stand. */
function stoodAt(someone: Someone, epochMs: number, age: number) {
  const { feet, yaw, being, poses } = someone;
  const seconds = epochMs / 1000;
  const stance = stanceOf(someone, seconds, age);
  const share =
    being?.back === undefined || !poses
      ? 0
      : smooth(clamp01((epochMs - being.back.since) / 1000 / POSES_FOR));
  if (!poses || share === 0) {
    const writhes = being?.state === 'lit' ? writhing(someone, seconds) : 0;
    return { feet, yaw: yaw + writhes, stance, share };
  }
  return {
    feet: between(feet, poses.feet, share),
    yaw: share === 1 ? poses.yaw : yaw + share * shortTurn(poses.yaw - yaw),
    stance: eased(stance, poses.stance, share),
    share,
  };
}

/** How much soot `being` has on it `age` seconds into its state, 0 to 1. */
function sootOf({ state }: Being, age: number): number {
  if (state === 'lit') return clamp01(age / CHARS);
  return state === 'homing' ? 1 - clamp01(age / CLEANS_FOR) : 1;
}

/** How far the face has come on a lunging body, `age` seconds in: its eyes at once, its mouth as it nears. */
const faceOf = (someone: Someone, age: number): Bared => ({
  eyes: ramp(age, 0.04, 0.16),
  gapes:
    ramp(age, 0.12, 0.32) *
    smooth(ramp(nearness(someone, age), LUNGE.opens, LUNGE.open)),
});

/** How `being`'s fire stands `age` seconds into its state; null where it has none. */
function fireOf({ state }: Being, age: number): Burning | null {
  if (state === 'lit') return catching(age);
  return state === 'doused' && age < DROWNED ? drowning(age) : null;
}

/** The steam off a body under the shower: one lot as each tongue goes, then wisps off its shoulders. */
function steamed(room: Room, joints: Joints, age: number, seconds: number) {
  const { neck, stature: tall } = joints;
  const lasts = 1.4;
  const off = hissing(joints, age).flatMap(({ at, ago, index }) =>
    puff(
      room,
      at,
      { rises: 0.3 * tall, drifts: 0.1 * tall, swells: 0.09 * tall },
      index,
      ago / lasts,
      lasts,
    ),
  );
  const wisps = [0, 1, 2].flatMap((index) => {
    const turn = seconds / 2.2 + index / 3;
    const share = turn - Math.floor(turn);
    return puff(
      room,
      plus(neck, times(UP, 0.06 * tall)),
      { rises: 0.3 * tall, drifts: 0.2 * tall, swells: 0.05 * tall },
      16 + index + 3 * Math.floor(turn),
      share,
      2.2,
    );
  });
  return [...off, ...(age > DROWNED * 0.4 ? wisps : [])];
}

/** `epochMs` in seconds, and how many of them `being` has been in its state. */
const timed = (being: Being | undefined, epochMs: number) => ({
  seconds: epochMs / 1000,
  age: being === undefined ? 0 : Math.max(0, (epochMs - being.since) / 1000),
});

/**
 * Any body but the viewer's own at `epochMs`, in its room's frame: a
 * mannequin at its gait, and on a being what its state puts on it — flames,
 * soot, steam, a face. The same for every viewer of one instant.
 */
export function someoneAt(someone: Someone, epochMs: number): Quad[] {
  const { room, scale, being, going } = someone;
  const { seconds, age } = timed(being, epochMs);
  const { feet, yaw, stance, share } = stoodAt(someone, epochMs, age);
  const { legs, joints, ...upper } = bodyOf(
    room,
    feet,
    yaw,
    GROWN * scale,
    stance,
    DUMMY,
  );
  const soot = being === undefined ? 0 : sootOf(being, age);
  const { trunk, arms, skull } =
    being === undefined || soot === 0
      ? upper
      : charred({ ...upper, joints }, soot, being.seed);
  if (being === undefined) return [...legs, ...trunk, ...arms, ...skull];
  const { state } = being;
  const quads = [...legs, ...trunk, ...arms, ...skull];
  if (share > 0) quads.push(standPlate(room, feet, share));
  const burning = fireOf(being, age);
  if (burning !== null) {
    const swept = times(joints.front, -0.9 * Math.min(1, going.swiftness));
    quads.push(...flames(room, joints, seconds, burning, swept));
  }
  if (state === 'doused') quads.push(...steamed(room, joints, age, seconds));
  if (state === 'lunging') {
    const twitch = Math.sin(Math.floor(seconds * 15) * 2.4);
    const { neck, skull: head, side, stature } = joints;
    quads.push(
      ...bar(
        room,
        [neck, head.middle],
        [NECK * stature, NECK * stature],
        side,
        SINEW,
      ),
      ...bared(room, joints, faceOf(someone, age), twitch),
    );
  }
  return quads;
}

/** A fire's light: its body's room, where it hangs in that room's frame, and how strong it is. */
export type Firelight = InRoomOf & { hangs: Vec3; shines: number };

/** The light a body gives at `epochMs`; null for one that is not on fire. */
export function firelightOf(
  { room, feet, scale, being }: Someone,
  epochMs: number,
): Firelight | null {
  if (being === undefined) return null;
  const { seconds, age } = timed(being, epochMs);
  const burning = fireOf(being, age);
  if (burning === null) return null;
  return {
    room,
    hangs: plus(feet, times(UP, 1.05 * GROWN * scale)),
    shines: scale * brightness(burning, seconds),
  };
}
