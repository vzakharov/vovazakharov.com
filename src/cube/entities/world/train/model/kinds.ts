/**
 * The kinds of train there are, how each goes, and which a line is likely to
 * have. The more other lines call at its stations, the likelier a modern one,
 * and never more than likelier: a line that leads nowhere may have an office.
 */
import { lerp } from '@/scene/shared/lib/ease';

import { METRE } from '@/cube/shared/lib/room-shape';

import type { Moves } from '../../line';

export const TRAIN_KINDS = ['old', 'steel', 'window', 'office'] as const;
export type TrainKind = (typeof TRAIN_KINDS)[number];

/** What a kind is rolled and run by. */
/** `doorWide` is how wide a doorway is. */
export type WithDoors = { doorWide: number };

type KindTraits = Moves &
  WithDoors & {
    /** How likely a line is to have it that meets no other, and one that meets all there could be: of 1 between them all. */
    odds: readonly [quiet: number, busy: number];
    /** The fewest carriages and the most. */
    carriages: readonly [number, number];
    /** How much it shakes, from 0 to 1. */
    shake: number;
    /** How long the rails of its line are, from joint to joint; null where they are welded into one. */
    rail: number | null;
  };

const KMH = METRE / 3.6;
const G = 9.81 * METRE;

export const TRAINS: Record<TrainKind, KindTraits> = {
  old: {
    odds: [0.5, 0.08],
    speed: 40 * KMH,
    pull: 0.8 * METRE,
    push: 0.3 * G,
    carriages: [2, 4],
    doorWide: 1.3 * METRE,
    shake: 1,
    rail: 12.5 * METRE,
  },
  window: {
    odds: [0.28, 0.17],
    speed: 45 * KMH,
    pull: 0.9 * METRE,
    push: 0.28 * G,
    carriages: [1, 3],
    doorWide: 1.3 * METRE,
    shake: 0.7,
    rail: 12.5 * METRE,
  },
  steel: {
    odds: [0.18, 0.45],
    speed: 60 * KMH,
    pull: METRE,
    push: 0.2 * G,
    carriages: [3, 5],
    doorWide: 1.3 * METRE,
    shake: 0.45,
    rail: 25 * METRE,
  },
  office: {
    odds: [0.04, 0.3],
    speed: 70 * KMH,
    pull: 1.2 * METRE,
    push: 0.14 * G,
    carriages: [2, 3],
    doorWide: METRE,
    shake: 0.15,
    rail: null,
  },
};

/** How many lines a line has to meet to have even odds between the quiet ones and the busy. */
const MET_HALF = 5;

/** The kind of train a line that meets `met` others has, by a die from 0 to 1. */
export function kindBy(met: number, die: number): TrainKind {
  const busy = (met * met) / (met * met + MET_HALF * MET_HALF);
  let left = die;
  for (const kind of TRAIN_KINDS) {
    left -= lerp(...TRAINS[kind].odds, busy);
    if (left < 0) return kind;
  }
  return 'old';
}
