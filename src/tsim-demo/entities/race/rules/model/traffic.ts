import { clamp01 } from '@/scene/shared/lib/ease';

import {
  BLACK_CHANCE,
  BLACK_WEIGHT,
  COLUMNS_AHEAD,
  COLUMNS_BEHIND,
  EASIEST,
  HEAT_SECONDS,
  LEAST_FED,
  LIVE_AHEAD,
  LIVE_BEHIND,
  MOST_OF_A_RING,
  SHORTEST_TRAIN,
  SHRUG,
  SPIKE_SPEED,
  TICK,
  TOP_SPEED,
  USUAL_RATE,
} from '../config/settings';
import { sure } from './chance';
import type { Neuron, Wire } from './net';
import type { Race, Ring, Spike, SpikeKind } from './race-state';
import type { TrainRolls } from './rolls';
import { layerOf, leaving, standing, wiresFrom } from './track';

/** The neuron at a place, or null where a word stands. */
export const neuronAt = (
  race: Race,
  column: number,
  i: number,
): Neuron | null => {
  const layer = layerOf(column);
  return layer === 0 ? null : sure(race.net.layers[layer - 1]?.[i]);
};

/** How many times a second it fires. */
function rateOf(race: Race, column: number, i: number): number {
  const neuron = neuronAt(race, column, i);
  const share = neuron
    ? neuron.base * neuron.worn
    : 1.4 / standing(race, column).length;
  return Math.min(16, race.traffic * USUAL_RATE * share);
}

/** What reaches a neuron in a second: all of it, and what is left once black has cancelled white. */
function fed(
  race: Race,
  column: number,
  i: number,
  kindOf: (source: number) => SpikeKind,
) {
  let all = 0;
  let net = 0;
  for (const wire of wiresFrom(race, column - 1)) {
    if (wire.target === i) {
      const sent = wire.strands * rateOf(race, column - 1, wire.source);
      all += sent;
      net += sent * (kindOf(wire.source) > 0 ? 1 : -BLACK_WEIGHT);
    }
  }
  return { all, net };
}

/**
 * Which kind a neuron sends, on every wire, drawn anew for every word. A neuron
 * never sends black if that would leave one ahead with far too little white.
 */
export function kindAt(race: Race, column: number, i: number): SpikeKind {
  if (layerOf(column) === 0) return 1;
  const known = race.kinds.get(column) ?? drawKinds(race, column);
  return sure(known[i]);
}

function drawKinds(race: Race, column: number): SpikeKind[] {
  const kinds = standing(race, column).map((): SpikeKind => 1);
  const starves = ({ target }: Wire) => {
    const { all, net } = fed(race, column + 1, target, (i) => sure(kinds[i]));
    return net < all * LEAST_FED;
  };
  const draws = kinds.map((_, neuron) => ({
    neuron,
    ...race.rolled.kinds.at({ column, neuron }),
  }));
  for (const { neuron: i, chance } of draws.toSorted(
    (a, b) => a.turn - b.turn,
  )) {
    kinds[i] = -1;
    if (
      chance > BLACK_CHANCE ||
      leaving(race, column, i).some((wire) => starves(wire))
    ) {
      kinds[i] = 1;
    }
  }
  race.kinds.set(column, kinds);
  return kinds;
}

/** How far one strand's spike moves a ring, so that its neuron fires at about its own rate. 0 if nothing feeds it. */
function pushOf(race: Race, column: number, i: number): number {
  if (column === 0) return 0;
  const { all, net } = fed(race, column, i, (source) =>
    kindAt(race, column - 1, source),
  );
  return all && rateOf(race, column, i) / Math.max(net, all * 0.2);
}

/** How busy a neuron has lately been, 0 to 1. Its wires have been just as busy, because it fires on all of them at once. */
export function busyness(race: Race, column: number, i: number): number {
  const neuron = neuronAt(race, column, i);
  return neuron ? clamp01((neuron.heat - 0.25) / 0.9) : 0.5;
}

export function ringAt(race: Race, column: number, i: number): Ring {
  let rings = race.rings.get(column);
  if (!rings) {
    rings = standing(race, column).map((_, neuron) => ({
      fullness: race.rolled.rings.at({ column, neuron }),
      flash: 0,
      lost: 0,
      silent: 0,
      fired: 0,
    }));
    race.rings.set(column, rings);
  }
  return sure(rings[i]);
}

/** The nearest column that every racer has left well behind. The wires before it are cleared. */
const leftBehind = ({ you, friend }: Race): number =>
  Math.min(you.column, friend.column) - COLUMNS_BEHIND;

/**
 * Whether spikes and racers alone move a column's rings, as they do around
 * every racer. Farther off, neurons fire at a steady rate and stand in for the
 * rest of the brain: a sketch this small, left to itself, falls silent layer
 * after layer.
 */
const isLive = ({ you, friend }: Race, column: number): boolean =>
  [you, friend].some(
    (rider) =>
      column > rider.column - LIVE_BEHIND &&
      column <= rider.column + LIVE_AHEAD,
  );

/** The spikes a neuron fires at once: more, the busier it usually is. */
function trainOf(race: Race, column: number, i: number): number {
  const neuron = neuronAt(race, column, i);
  if (!neuron) return SHORTEST_TRAIN + 1;
  return SHORTEST_TRAIN + Number(neuron.base > 0.5) + Number(neuron.base > 1);
}

/** Puts a train on a wire: from its neuron at `along` 0, else with its last spike there. */
function send(
  race: Race,
  column: number,
  wire: Wire,
  along: number,
  train: TrainRolls,
) {
  const { spikes } = race;
  const kind = kindAt(race, column, wire.source);
  const count = trainOf(race, column, wire.source);
  const speed = TOP_SPEED * (SPIKE_SPEED + train.speed);
  let lead = train.start;
  for (let nth = 0; nth < count; nth += 1) {
    const { gap, strand } = train.spikes.at({ nth });
    if (along === 0 || along + lead < 1) {
      spikes.push({
        column,
        wire,
        along: along && along + lead,
        lead: along ? 0 : lead,
        kind,
        dose: 1 / count,
        caughtBy: null,
        offMiddle: Math.floor(strand * wire.strands) - (wire.strands - 1) / 2,
        speed,
      });
    }
    lead += gap;
  }
}

/** Fills a column's wires as if its neurons had been firing all along. */
function crowd(race: Race, column: number) {
  for (const wire of wiresFrom(race, column)) {
    const { source, target } = wire;
    const drawn = race.rolled.crowds.at({ column, source, target });
    const trains =
      (rateOf(race, column, source) * 0.4) / (TOP_SPEED * SPIKE_SPEED);
    for (let nth = Math.floor(trains + drawn.trains) - 1; nth >= 0; nth -= 1) {
      const along = drawn.along.at({ nth });
      send(race, column, wire, along, drawn.train.at({ nth }));
    }
  }
}

/** Puts spikes on the wires ahead of the foremost racer that have none yet. */
function crowdAhead(race: Race) {
  const last = Math.max(race.you.column, race.friend.column) + COLUMNS_AHEAD;
  while (race.filled < last) {
    race.filled += 1;
    crowd(race, race.filled);
  }
}

/** Clears the wires and fills them anew, all around the racers. */
export function crowdAnew(race: Race) {
  race.spikes = [];
  race.filled = Math.max(1, leftBehind(race)) - 1;
  crowdAhead(race);
}

/** Moves a ring. A full one fires its neuron on every wire and lets waiting racers go. */
export function fill(race: Race, column: number, i: number, much: number) {
  const ring = ringAt(race, column, i);
  if (much < 0) ring.lost += Math.min(ring.fullness, -much);
  ring.fullness = Math.max(0, ring.fullness + much);
  if (ring.fullness < 1) return;
  ring.fullness = Math.min(0.9, ring.fullness - 1);
  ring.flash = 1;
  ring.silent = 0;
  ring.lost = 0;
  const firing = ring.fired;
  ring.fired += 1;
  if (column >= leftBehind(race) - 1 && column <= race.filled) {
    const neuron = neuronAt(race, column, i);
    if (neuron) neuron.heat += 1 / (HEAT_SECONDS * race.traffic * USUAL_RATE);
    for (const wire of leaving(race, column, i)) {
      const { source, target } = wire;
      send(
        race,
        column,
        wire,
        0,
        race.rolled.trains.at({ column, source, target, firing }),
      );
    }
  }
  for (const rider of [race.you, race.friend]) {
    if (
      rider.waited &&
      rider.column + 1 === column &&
      rider.wire.target === i
    ) {
      rider.released = true;
    }
  }
}

/** How far behind the racers the rings and kinds stay as they were, in case one rides back. */
const KEPT_COLUMNS = 60;

/** A column no spike is ever in, for those that have arrived. */
const GONE = -9;

/**
 * A spike moves the ring of the neuron it reaches. One that has just fired is
 * hard to fill and easy to empty, and one that has long been silent the other
 * way round. Without this, layer after layer falls silent, and black spikes
 * could keep a neuron shut for good.
 */
export function land(race: Race, spike: Spike) {
  const column = spike.column + 1;
  const { target, strands } = spike.wire;
  spike.column = GONE;
  if (!isLive(race, column)) return;
  const overdue =
    ringAt(race, column, target).silent * rateOf(race, column, target);
  const much = strands * pushOf(race, column, target);
  const filled = much * Math.min(EASIEST, 0.2 + 1.3 * overdue);
  const emptied = (BLACK_WEIGHT * much) / Math.max(1, SHRUG * overdue);
  fill(
    race,
    column,
    target,
    spike.dose *
      (spike.kind > 0
        ? Math.min(MOST_OF_A_RING, filled)
        : -Math.min(MOST_OF_A_RING, emptied)),
  );
}

/** What is left after a tick of something that fades `rate` times over in a second. */
const kept = (rate: number): number => 1 - TICK * rate;
const HEAT_KEPT = kept(1 / HEAT_SECONDS);
const DART_KEPT = kept(30);
const FLASH_KEPT = kept(5);
const LOST_KEPT = kept(6);

/** Everything the brain does by itself in a tick. */
export function flow(race: Race) {
  const hidden = leftBehind(race);
  for (const spike of race.spikes) {
    if (spike.caughtBy || spike.column < 0) continue;
    const lead = spike.lead * DART_KEPT;
    spike.along += spike.speed * TICK + spike.lead - lead;
    spike.lead = lead;
    if (spike.along >= 1) land(race, spike);
  }
  for (
    let column = Math.max(0, hidden - 1);
    column <= race.filled;
    column += 1
  ) {
    const live = isLive(race, column);
    for (const i of standing(race, column).keys()) {
      const neuron = neuronAt(race, column, i);
      if (neuron) neuron.heat *= HEAT_KEPT;
      if (!live || pushOf(race, column, i) === 0) {
        fill(race, column, i, TICK * rateOf(race, column, i));
      } else ringAt(race, column, i).silent += TICK;
    }
  }
  for (const column of race.rings.keys()) {
    if (column < hidden - KEPT_COLUMNS) {
      race.rings.delete(column);
      race.kinds.delete(column);
    }
  }
  race.spikes = race.spikes.filter(
    (spike) => spike.column >= 0 && spike.column >= hidden - 1,
  );
  crowdAhead(race);
}

export function fade(race: Race) {
  for (const rings of race.rings.values()) {
    for (const ring of rings) {
      ring.flash *= FLASH_KEPT;
      ring.lost *= LOST_KEPT;
    }
  }
}
