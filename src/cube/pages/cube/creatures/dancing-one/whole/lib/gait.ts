import { clamp, lerp, smooth, smoothstep } from '@/scene/shared/lib/ease';

import type { InRoom } from '@/cube/entities/world';
import type { Floor } from '@/cube/features/decor';

import { gapBetween, type Standing } from '../../../roam';
import {
  type Body,
  bodyBetween,
  bodyOn,
  type Feet,
  FEET_PIXEL,
  feetBetween,
  feetOn,
  type Limbs,
  type Mark,
  moved,
  PIXEL,
  type Scaled,
  strided,
} from '../../figure';
import {
  dancing,
  type Dice,
  floorOf,
  type Stepped,
  stepsOn,
  type Struck,
  TAP_EVERY,
} from '../../numbers';
import type { Both } from '../../round';
import {
  type Afoot,
  LATE,
  type OnBeat,
  type Opened,
  passagesOf,
  roomAbout,
  type Which,
} from './afoot';
import {
  bodyIn,
  feetIn,
  FOOTFALL,
  isMuddled,
  landingsIn,
  type Moves,
  type Sleeves,
  type Turned,
} from './passages';

/** How one steps: how big its pixel is, how far a foot is from its middle and how high it is picked up, in those. */
type Steps = Scaled & { stance: number; picksUp: number };

const GAITS_OF: Both<Steps> = {
  body: { pixel: PIXEL, stance: 145, picksUp: 16 },
  feet: { pixel: FEET_PIXEL, stance: 57, picksUp: 34 },
};

/** The farthest a foot is ahead of its place, or to its side, in room sides. */
const STRETCHES = 0.05;

/** Seconds a pose takes to give way to how one walks, and as many back. */
const GIVES_WAY = 1.4;

/** The whole beat `t` falls in, and how far into that it is. */
const beatAt = ({
  sinceDusk,
  beats,
}: OnBeat): readonly [nth: number, into: number] => {
  const beat = beats.at(sinceDusk);
  const nth = Math.floor(beat);
  return [nth, beat - nth];
};

/**
 * How the feet are off their places in one who goes where `at` says, in step:
 * on each beat one is put forward to where it will stand till the next but one,
 * while the other stays where it was put. Null over a beat on which it goes
 * nowhere.
 */
function stepping(
  at: (second: number) => Standing,
  now: OnBeat,
  { pixel, stance, picksUp }: Steps,
): Partial<Limbs> | null {
  const [nth, into] = beatAt(now);
  const { of } = now.beats;
  const [was, stands, next] = [
    at(of(nth - 0.5)),
    at(of(nth + 0.5)),
    at(of(nth + 1.5)),
  ];
  const isStill =
    gapBetween(was, next) < 1e-3 &&
    Math.abs(Math.sin((next.yaw - was.yaw) / 2)) < 0.01;
  if (isStill) return null;
  const hip = at(now.sinceDusk);
  const [cos, sin] = [Math.cos(hip.yaw), Math.sin(hip.yaw)];
  const steps = stepsOn(nth);
  const placed = (put: Standing, way: 1 | -1) => {
    const side = way * stance * pixel;
    const [east, south] = [
      put.u - Math.sin(put.yaw) * side - (hip.u - sin * side),
      put.v + Math.cos(put.yaw) * side - (hip.v + cos * side),
    ];
    const held = (off: number) => clamp(off, -STRETCHES, STRETCHES) / pixel;
    return {
      ahead: held(east * cos + south * sin),
      aside: way * held(south * cos - east * sin),
    };
  };
  const [swings, rests] =
    steps === 'left' ? ([-1, 1] as const) : ([1, -1] as const);
  const [from, to, still] = [
    placed(was, swings),
    placed(next, swings),
    placed(stands, rests),
  ];
  const share = smooth(into);
  const swung = {
    ahead: lerp(from.ahead, to.ahead, share),
    aside: lerp(from.aside, to.aside, share),
    up: 4 * into * (1 - into) * picksUp,
  };
  return steps === 'left'
    ? {
        leftAhead: swung.ahead,
        leftAside: swung.aside,
        leftUp: swung.up,
        rightAhead: still.ahead,
        rightAside: still.aside,
      }
    : {
        rightAhead: swung.ahead,
        rightAside: swung.aside,
        rightUp: swung.up,
        leftAhead: still.ahead,
        leftAside: still.aside,
      };
}

/** As far through the beat as `now` is, by the clock numbers go by. */
const byBeat = (now: OnBeat): number => now.beats.at(now.sinceDusk) * TAP_EVERY;

/** What the foot that steps on a beat adds to that of its own, being who they are. */
function flourish(throws: Dice, beat: number): Stepped | null {
  if (throws.share(beat) > 0.4) return null;
  const { does } = throws.step(beat);
  return does === 'hop' || does === 'brush'
    ? null
    : { does, foot: stepsOn(beat) };
}

/** What a foot does on a `beat` it is not going anywhere on. */
const marking = (throws: Dice, beat: number): Stepped => throws.step(beat);

/** Either on its way at an instant: where, turned as it dances; what the passage it is in does to it; and how its feet are off their places, null where it goes nowhere. */
function onTheWay<Moved extends Turned>(
  which: Which,
  { walk, now }: Afoot,
  movesOn: (beat: number) => Moved | null,
): { mark: Mark; moves: Moved | null; limbs: Partial<Limbs> | null } {
  const { from, going } = walk.goes[which];
  const at = (second: number): Standing => {
    const { u, v, yaw } = going.at(second - from);
    const { turnedBy = 0 } = movesOn(now.beats.at(second)) ?? {};
    return { u, v, yaw: yaw + turnedBy };
  };
  const limbs = stepping(at, now, GAITS_OF[which]);
  const moves = movesOn(now.beats.at(now.sinceDusk));
  const { carried = 0 } = moves ?? {};
  return {
    mark: at(now.sinceDusk),
    moves,
    limbs: limbs && strided(limbs, 1 - carried),
  };
}

/** What the feet have landed in the last beat before an instant: on which beat, and how loud. */
function heard(
  { now, throws }: Afoot,
  opened: Opened | null,
  isStill: boolean,
) {
  const beat = now.beats.at(now.sinceDusk);
  if (opened === null) {
    const nth = Math.floor(beat);
    const isSilent = isStill && marking(throws, nth - 1).does === 'rest';
    return isSilent ? [] : [{ lands: nth, loudness: FOOTFALL }];
  }
  const { passage, begunOn } = opened;
  return landingsIn(passage)
    .map(([into, loudness]) => ({ lands: begunOn + into, loudness }))
    .filter(({ lands }) => lands <= beat && lands > beat - 1);
}

/** The feet on their way at an instant, and what is heard of them. */
export function feetAfoot(afoot: Afoot): { feet: Feet; struck: Struck[] } {
  const { walk, now, throws } = afoot;
  const { from, to } = walk.goes.feet;
  const { sinceDusk: t, beats } = now;
  const passages = passagesOf('feet', afoot);
  const movesOn = (beat: number): Moves<Feet> | null => {
    const opened = passages(beat);
    return opened && feetIn(opened.passage, beat - opened.begunOn);
  };
  const { mark, moves, limbs } = onTheWay('feet', afoot, movesOn);
  const danced =
    moves?.held ??
    dancing(
      (beat) =>
        limbs === null ? marking(throws, beat) : flourish(throws, beat),
      byBeat(now),
      limbs === null ? 1 : 0.6,
    );
  let feet = moved(moved(feetOn(mark), limbs ?? {}), danced);
  if (walk.after !== null) {
    feet = feetBetween(walk.after.feet, feet, smooth((t - from) / GIVES_WAY));
  }
  if (walk.before !== null) {
    feet = feetBetween(walk.before.feet, feet, smooth((to - t) / GIVES_WAY));
  }
  feet = { ...feet, ...mark };
  return {
    feet,
    struck: heard(afoot, passages(beats.at(t)), limbs === null)
      .map(({ lands, loudness }) => ({
        landsAt: beats.of(lands),
        cue: 'knock' as const,
        loudness,
        source: floorOf(feet),
      }))
      .filter(({ landsAt }) => landsAt >= from),
  };
}

/** Clear floor about it, in room sides, with less than which it goes on with its sleeves up over its head, and with more than which they are out to its sides. */
const FOLDS = { whole: 0.13, from: 0.215 };
/** Its sleeves up, as a dancer's arms are, and as narrow as it gets. */
const SLEEVES_UP = { reach: 1.45, left: 1.6, right: 0.3 };

/** How far up the big one holds its sleeves at a place of `floor`: 1 where they would not go by. */
const foldedAt = (floor: Floor, at: InRoom): number =>
  1 - smoothstep(FOLDS.whole, FOLDS.from, roomAbout(floor, at));

/** How it carries itself on its way: swung from hem to hem with the music, its sleeves out by as much more as they are `flung`, and up as far as they are `folded`. */
function swaying(mark: Mark, now: OnBeat, { flung, folded }: Sleeves): Body {
  const beat = now.beats.at(now.sinceDusk);
  const sway = Math.sin(Math.PI * beat);
  const bob = Math.sin(Math.PI * beat) ** 2;
  return bodyOn(mark, {
    lean: 0.05 * sway,
    nod: 0.1 * bob,
    crumple: 0.015 * bob,
    reach: SLEEVES_UP.reach * folded,
    leftSleeve: lerp(0.12 + 0.3 * sway + flung, SLEEVES_UP.left, folded),
    rightSleeve: lerp(
      -0.55 - 0.3 * sway + 1.3 * flung,
      SLEEVES_UP.right,
      folded,
    ),
  });
}

/** The big one on its way after them at an instant. */
export function bodyAfoot(afoot: Afoot): Body {
  const { walk, now, throws, nightLasts, floor } = afoot;
  const { from, to } = walk.goes.body;
  const { sinceDusk: t, beats } = now;
  const passages = passagesOf('body', afoot);
  const movesOn = (beat: number) => {
    const opened = passages(beat);
    if (opened === null) return null;
    const { passage, begunOn } = opened;
    const muddled = isMuddled(passage, beats.of(begunOn) / nightLasts);
    return bodyIn(passage, beat - begunOn, muddled);
  };
  const { mark, moves, limbs } = onTheWay('body', afoot, movesOn);
  const danced =
    moves?.held ??
    dancing(
      (beat) => (limbs === null ? marking(throws, beat - LATE.body) : null),
      byBeat(now),
      1.2,
    );
  const { flung = 0, folded = 0 } = moves?.sleeves ?? {};
  const sleeves = { flung, folded: Math.max(foldedAt(floor, mark), folded) };
  let body = moved(moved(swaying(mark, now, sleeves), limbs ?? {}), danced);
  if (walk.after !== null) {
    body = bodyBetween(walk.after.body, body, smooth((t - from) / GIVES_WAY));
  }
  if (walk.before !== null) {
    body = bodyBetween(walk.before.body, body, smooth((to - t) / GIVES_WAY));
  }
  return { ...body, ...mark };
}
