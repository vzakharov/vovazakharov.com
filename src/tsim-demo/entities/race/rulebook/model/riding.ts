import { clamp } from '@/scene/shared/lib/ease';

import {
  HIT_REACH,
  JUMP_SECONDS,
  LAYERS,
  TICK,
  TOP_SPEED,
  WAKE_GAP,
} from '../config/settings';
import { drawn, sure } from './chance';
import { edgeOf, type Wire } from './net';
import type { Race, Rider, Spike, Who } from './race-state';
import { nextWire } from './steering';
import { layerOf, leaving } from './track';
import { fill, land, neuronAt } from './traffic';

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
    path: [],
    goingBack: false,
    shunned: null,
    paidAt: '',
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

/** Rides back along the wire it came by, from a neuron that isn't firing. Real spikes only go forward. */
export function turnBack(rider: Rider) {
  if (rider.waited === 0) return;
  rider.goingBack = true;
  rider.waited = 0;
  rider.released = false;
  rider.speed = 0;
}

/** The next draw a racer decides something by. */
export function whim(race: Race, rider: Rider): number {
  const { decisions: decision } = rider;
  rider.decisions += 1;
  return race.rolled.whims.at({ decision });
}

/** Leaves the neuron it has come to, or, coming back to one, leaves that again. */
function board(
  race: Race,
  rider: Rider,
  column: number,
  source: number,
  again = false,
) {
  if (!again) {
    if (layerOf(column) === 0) rider.path = [];
    else rider.path.push(rider.wire);
  }
  rider.column = column;
  rider.along = 0.03;
  rider.waited = 0;
  rider.released = false;
  rider.goingBack = false;
  if (rider.who === 'you') {
    rider.wire = sure(nextWire(race, column, source));
    race.steering.picked = null;
  } else {
    rider.wire = drawn(
      leaving(race, column, source),
      (wire) => (wire === rider.shunned ? 0.01 : wire.strands),
      whim(race, rider),
    );
  }
  rider.shunned = null;
  const edge = edgeOf(rider.wire);
  rider.steeringTo = clamp(rider.offMiddle, -edge, edge);
  rider.offMiddle = rider.steeringTo;
}

/** Comes back to the neuron it left. That one has let it through once, so it doesn't queue there again. */
function comeBack(race: Race, rider: Rider) {
  const holdingBack = rider.who === 'you' && race.steering.throttle < 0;
  const before = holdingBack ? rider.path.pop() : undefined;
  if (before) {
    rider.wire = before;
    rider.passed.pop();
    rider.column -= 1;
    rider.along = 0.99;
    rider.steeringTo = 0;
    rider.offMiddle = 0;
  } else {
    rider.shunned = rider.wire;
    board(race, rider, rider.column, rider.wire.source, true);
  }
}

const caughtBy = (race: Race, rider: Rider): Spike[] =>
  race.spikes.filter((spike) => spike.caughtBy === rider);

/** Reaches a neuron and starts waiting there, with whatever its wake has caught. */
function arrive(race: Race, rider: Rider) {
  const column = rider.column + 1;
  const { target, strands } = rider.wire;
  rider.waited = TICK;
  // It helps to fill the ring once, or rocking back and forth would fire a stuck neuron.
  const here = `${String(column)}/${String(target)}`;
  if (rider.paidAt !== here) {
    rider.paidAt = here;
    fill(race, column, target, 0.22 + strands * 0.06);
  }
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
  if (rider.goingBack) {
    rider.along += rider.speed * TICK;
    if (rider.along <= 0) comeBack(race, rider);
    return;
  }
  if (rider.waited) {
    rider.waited += TICK;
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
  const goal = rider.goingBack ? -TOP_SPEED * 0.85 : top;
  const now = rider.hurt > 0.5 ? Math.sign(goal) * TOP_SPEED * 0.12 : goal;
  rider.speed += (now - rider.speed) * TICK * 8;
}

/** Whether a spike is still free and rides the strand a racer is on. */
export const sharesStrand = (rider: Rider, spike: Spike): boolean =>
  !spike.caughtBy &&
  spike.wire === rider.wire &&
  spike.column === rider.column &&
  Math.abs(spike.offMiddle - rider.offMiddle) < 0.6;

/** Whether a racer is just now running into a spike on its own strand. */
function runsInto(rider: Rider, spike: Spike): boolean {
  if (
    !sharesStrand(rider, spike) ||
    Math.abs(spike.along - rider.along) >= HIT_REACH
  ) {
    return false;
  }
  return rider.speed < 0
    ? spike.along < rider.along
    : spike.along > rider.along && spike.speed < rider.speed;
}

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
      rider.hurt = Math.abs(rider.speed) > TOP_SPEED * 1.1 ? 1.9 : 1.1;
      rider.eager = 0;
      for (const caught of caughtBy(race, rider)) caught.caughtBy = null;
      return;
    }
    if (!rider.goingBack && spike.kind > 0) spike.caughtBy = rider;
  }
}
