import type { Ramped, Ranged } from '@/kernel/shared/typings';

import { clamp01 } from '@/scene/shared/lib/ease';

import type { InRoomOf, Setting } from '@/cube/entities/world';
import type { Climber, Lasting, Stay } from '@/cube/features/creatures';
import { groundIn, pinSpotIn, reaching } from '@/cube/features/decor';

import { thresholdOf } from '../../../roam';
import { KICK_TAKES, waitHeard } from '../../temper';
import { frontsIn } from './fronts';
import { beforeDoor, crossingAt, HER_HEIGHT, homeBy } from './stances';
import {
  callsIn,
  type OfRoom,
  passingIn,
  spareOf,
  stepTakes,
  type Stop,
  turnedRound,
  type Visited,
  walkedOver,
  waysBy,
} from './stops';
import { kickOf, type Stretch, walkOver } from './stretches';

/** A room as she goes about it: one thing after another without a gap. */
export type Round = readonly Stretch[];

/** A room she is in from second `from` on, and whether she goes on by a door. */
type Going = InRoomOf & Ramped & { kicksDoor: boolean };

/** That room, as it is `visited` with those `stops`: whatever time they leave is waited, and where nothing is stopped for, walked. */
function gone(
  visited: Visited,
  stops: readonly Stop[],
  { room, from, kicksDoor }: Going,
): Stretch[] {
  const { night, visit, seconds, nightGone } = visited;
  const ways = waysBy(visited, stops);
  const spare = Math.max(0, spareOf(visited, stops));
  const steps = ways.reduce((sum, { length }) => sum + length, 0);
  const waited = stops.reduce((sum, { least }) => sum + least, 0);
  const each = waited > 0 ? stepTakes(nightGone) : seconds / steps;
  const stretches: Stretch[] = [];
  let now = from;
  const until = (takes: number): Ranged => {
    const span = { from: now, to: now + takes };
    now = span.to;
    return span;
  };
  for (const [leg, way] of ways.entries()) {
    const stop = stops[leg];
    if (way.length > 0) {
      stretches.push(
        walkOver(until(way.length * each), way, kicksDoor && !stop),
      );
    }
    if (stop === undefined) break;
    const { stands, awaits, least, kicks } = stop;
    const span = until(least * (1 + spare / waited));
    const wait = { ...span, night, waitNth: 100 * visit + leg };
    stretches.push({
      does: 'wait',
      ...span,
      stands,
      awaits,
      wait,
      cries: waitHeard(wait),
    });
    if (kicks !== null) {
      stretches.push(kickOf(kicks, now, room));
      now += KICK_TAKES;
    }
  }
  return stretches;
}

/** How much room she cannot do without on either side of her, on a way. */
const ELBOWS = 0.06;

/** Seconds she waits before her sheet for the night to be over. */
const DAWN_IN = 7;

/** When a night she is out in lasts from and to, out of her paper. */
type OutFor = Climber & Lasting;

/** How she goes about `setting`, the room of `stay`, in a night out for so long. */
export function roundIn(
  setting: Setting,
  stay: Stay,
  ofRoom: OfRoom,
  { climbTakes, nightLasts }: OutFor,
): Round {
  const { enters, leaves, isErrand, from, to } = stay;
  const floor = groundIn(setting, { tall: HER_HEIGHT });
  const spot = pinSpotIn(setting);
  const home = () => {
    if (spot === null) throw new Error('No sheet to come back to');
    return homeBy(floor, spot);
  };
  const stances = [
    enters ? crossingAt(enters, true) : home(),
    leaves ? crossingAt(leaves, false) : home(),
  ] as const;
  const begins = enters ? from : climbTakes;
  const ends = leaves ? to : nightLasts - climbTakes;
  const visited: Visited = {
    ...ofRoom,
    ground: floor,
    ends: stances,
    walked: walkedOver(ofRoom, floor),
    seconds: ends - begins,
    nightGone: clamp01(begins / nightLasts),
  };
  const within = enters ? thresholdOf(enters, true).inside : stances[0];
  const fronts = frontsIn(
    setting,
    floor,
    reaching(floor, within, { elbows: ELBOWS }),
  );
  const hasDoor = leaves?.hasLeaf === true;
  const door = hasDoor ? beforeDoor(leaves, false) : null;
  const lookouts = [
    ...turnedRound(visited, false).map(({ stands }) => stands),
    ...(enters ? [beforeDoor(enters, true)] : []),
    ...(leaves ? [beforeDoor(leaves, false)] : []),
  ];
  // Before her sheet again, she waits for the dawn.
  const last = leaves
    ? []
    : [
        {
          stands: stances[1],
          awaits: 'dawn' as const,
          rings: [],
          least: DAWN_IN,
          kicks: null,
        },
      ];
  const stops = isErrand
    ? callsIn(visited, { fronts, lookouts }, last)
    : passingIn(visited, fronts, door);
  const { room } = setting;
  return gone(visited, stops, { room, from: begins, kicksDoor: hasDoor });
}
