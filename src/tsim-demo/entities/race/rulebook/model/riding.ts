import { clamp } from '@/scene/shared/lib/ease';

import {
  GRACE_SECONDS,
  HIT_REACH,
  JUMP_SECONDS,
  LAYERS,
  LONGEST_WAIT,
  STUMBLE_SECONDS,
  STUMBLE_SPEED,
  TICK,
  TOP_SPEED,
  WAKE_GAP,
} from '../config/settings';
import { drawn, sure } from './chance';
import { edgeOf, type Wire } from './net';
import type { Race, Rider, Spike, Who } from './race-state';
import { nextWire } from './steering';
import { layerOf, leaving } from './track';
import { fill, land, neuronAt, ringAt } from './traffic';

export function newRider(who: Who, wire: Wire): Rider {
  return {
    who,
    column: 0,
    wire,
    along: 0,
    offMiddle: 0,
    speed: TOP_SPEED,
    hurt: 0,
    slide: 0,
    steeringTo: 0,
    waited: 0,
    released: false,
    leap: 0,
    rest: 0,
    eager: 0,
    trail: [],
    passed: [],
    decisions: 0,
  };
}

/** Asks for a jump. One asked for just before it is possible still counts. */
export function jump(rider: Rider) {
  rider.eager = 0.14;
}

/** How high off its wire a jump has taken a racer, in pixels. */
export const heightOf = ({ leap }: Rider): number =>
  leap ? Math.sin(Math.PI * (1 - leap / JUMP_SECONDS)) * 40 : 0;

/** How much of a ring the time a racer has waited makes up for. */
export const waitedShare = ({ waited }: Rider): number => waited / LONGEST_WAIT;

/** Whether a racer has run into a spike and is still slowed by it. */
export const hasStumbled = ({ hurt }: Rider): boolean => hurt > GRACE_SECONDS;

/** The next draw a racer decides something by. */
export function whim(race: Race, rider: Rider): number {
  const { decisions: decision } = rider;
  rider.decisions += 1;
  return race.rolled.whims.at({ decision });
}

/** Leaves the neuron it has come to. */
function board(race: Race, rider: Rider, column: number, source: number) {
  rider.column = column;
  rider.along = 0.03;
  rider.waited = 0;
  rider.released = false;
  if (rider.who === 'you') {
    rider.wire = sure(nextWire(race, column, source));
    race.steering.picked = null;
  } else {
    rider.wire = drawn(
      leaving(race, column, source),
      (wire) => wire.strands,
      whim(race, rider),
    );
  }
  const edge = edgeOf(rider.wire);
  rider.steeringTo = clamp(rider.offMiddle, -edge, edge);
  rider.offMiddle = rider.steeringTo;
}

const caughtBy = (race: Race, rider: Rider): Spike[] =>
  race.spikes.filter((spike) => spike.caughtBy === rider);

/** Reaches a neuron and starts waiting there, with whatever its wake has caught. */
function arrive(race: Race, rider: Rider) {
  const column = rider.column + 1;
  const { target, strands } = rider.wire;
  rider.waited = TICK;
  fill(race, column, target, 0.22 + strands * 0.06);
  for (const spike of caughtBy(race, rider)) {
    spike.caughtBy = null;
    spike.along = 1;
    land(race, spike);
  }
}

/**
 * Moves a racer on by a tick. `finish` is called when it reaches a word,
 * and says which gate it goes on from, or null if the race is over.
 */
export function ride(race: Race, rider: Rider, finish: () => number | null) {
  rider.slide *= 1 - TICK * 7;
  if (rider.waited) {
    rider.waited += TICK;
    const { fullness } = ringAt(race, rider.column + 1, rider.wire.target);
    if (fullness + waitedShare(rider) >= 1) rider.released = true;
  } else {
    rider.along = Math.max(0.01, rider.along + rider.speed * TICK);
    for (const [i, spike] of caughtBy(race, rider).entries()) {
      spike.column = rider.column;
      spike.wire = rider.wire;
      spike.offMiddle = rider.offMiddle;
      spike.along = Math.max(0.005, rider.along - (i + 1) * WAKE_GAP);
    }
    if (rider.along < 1) return;
    rider.along = 1;
    if (layerOf(rider.column) === LAYERS) {
      const gate = finish();
      if (gate !== null) board(race, rider, rider.column + 1, gate);
      return;
    }
    arrive(race, rider);
  }
  if (rider.released) {
    const column = rider.column + 1;
    const { target } = rider.wire;
    rider.passed.push(sure(neuronAt(race, column, target)));
    board(race, rider, column, target);
  }
}

/** Sets a racer's speed and jump, `top` being what it now rides at. */
export function gather(rider: Rider, top: number) {
  const cool = (seconds: number) => Math.max(0, seconds - TICK);
  rider.hurt = cool(rider.hurt);
  rider.eager = cool(rider.eager);
  rider.rest = cool(rider.rest);
  if (rider.leap) {
    const falling = TICK * Math.max(1, rider.speed / TOP_SPEED);
    rider.leap = rider.waited ? 0 : Math.max(0, rider.leap - falling);
    if (!rider.leap) rider.rest = 0.07;
  } else if (rider.eager && !rider.rest && !rider.waited) {
    rider.leap = JUMP_SECONDS;
    rider.eager = 0;
  }
  const now = hasStumbled(rider) ? TOP_SPEED * STUMBLE_SPEED : top;
  rider.speed += (now - rider.speed) * TICK * 8;
}

/** Whether a spike is still free and rides the strand a racer is on. */
export const sharesStrand = (rider: Rider, spike: Spike): boolean =>
  !spike.caughtBy &&
  spike.wire === rider.wire &&
  spike.column === rider.column &&
  Math.abs(spike.offMiddle - rider.offMiddle) < 0.6;

/** Whether a racer is just now running into a spike on its own strand. */
const runsInto = (rider: Rider, spike: Spike): boolean =>
  sharesStrand(rider, spike) &&
  spike.along > rider.along &&
  spike.along - rider.along < HIT_REACH &&
  spike.speed < rider.speed;

/**
 * Only a spike on its own strand can hit a racer, and only if it runs into it.
 * Jump over a white one and it is caught in your wake: it lands when you do,
 * sooner than it would have. A fall lets go of all of them.
 */
export function meetSpikes(race: Race, rider: Rider) {
  if (
    rider.hurt ||
    rider.waited ||
    rider.along <= 0.05 ||
    rider.along >= 0.975
  ) {
    return;
  }
  for (const spike of race.spikes) {
    if (!runsInto(rider, spike)) continue;
    if (
      rider.who === 'friend' &&
      !rider.leap &&
      !rider.rest &&
      whim(race, rider) < 0.55
    ) {
      rider.leap = JUMP_SECONDS;
      rider.eager = 0;
    }
    if (!rider.leap) {
      const hurried = rider.speed > TOP_SPEED * 1.1;
      rider.hurt = STUMBLE_SECONDS * (hurried ? 2 : 1) + GRACE_SECONDS;
      rider.eager = 0;
      for (const caught of caughtBy(race, rider)) caught.caughtBy = null;
      return;
    }
    if (spike.kind > 0) spike.caughtBy = rider;
  }
}
