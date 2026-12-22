import { pick } from '@/kernel/shared/lib/collections';

import { clamp } from '@/scene/shared/lib/ease';
import type { WithColumn, WithSource } from '@/scene/shared/lib/plane';

import { TICK } from '../config/settings';
import { most, sure } from './chance';
import type { Wire } from './net';
import type { Race } from './race-state';
import { down, leaving, spotOn, standing, thickest } from './track';

const heightOfEnd = (race: Race, column: number, wire: Wire): number =>
  down(race, sure(standing(race, column + 1)[wire.target]));

/** The wires out of a neuron, the one that ends highest first. */
const fan = (race: Race, column: number, source: number): Wire[] =>
  leaving(race, column, source).toSorted(
    (a, b) => heightOfEnd(race, column, a) - heightOfEnd(race, column, b),
  );

/**
 * The wire you will leave a neuron by: the one picked with the keys, else the
 * last one up or down while a key is held, else the one that ends nearest to
 * the pointer, else the thickest. The wire you have just come back on is
 * offered again only if you pick it.
 */
export function nextWire(
  race: Race,
  column: number,
  source: number,
): Wire | null {
  const { you, steering } = race;
  const wires = fan(race, column, source);
  if (wires.length === 0) return null;
  if (steering.picked && wires.includes(steering.picked))
    return steering.picked;
  const others = wires.filter(
    (wire) => wire !== you.shunned && !(you.goingBack && wire === you.wire),
  );
  const offered = others.length > 0 ? others : wires;
  if (steering.held !== 0) return sure(offered.at(steering.held < 0 ? 0 : -1));
  const { aim } = steering;
  if (aim === null) return thickest(offered);
  return most(
    offered,
    (wire) => -Math.abs(heightOfEnd(race, column, wire) - aim),
  );
}

/** A place where a wire is chosen: a column, and which neuron or word of it. */
type Choice = WithColumn & WithSource;

/** The neuron you will next choose a wire at, and the wire as it now stands. */
export function choiceAhead({ you }: Race): Choice {
  const { column, wire, goingBack } = you;
  return goingBack
    ? { column, ...pick(wire, 'source') }
    : { column: column + 1, source: wire.target };
}

export function wireAhead(race: Race): Wire | null {
  const { column, source } = choiceAhead(race);
  return nextWire(race, column, source);
}

/** The outermost strand of a wire, counted from its middle. */
const edgeOf = ({ strands }: Wire): number => (strands - 1) / 2;

/** One tap moves you a strand over and picks the next wire up or down, until you ride it. */
export function steer(race: Race, step: -1 | 1) {
  const { you, steering } = race;
  const { column, source } = choiceAhead(race);
  const wires = fan(race, column, source);
  const edge = edgeOf(you.wire);
  steering.aim = null;
  you.steeringTo = clamp(you.steeringTo + step, -edge, edge);
  if (wires.length > 0) {
    const now = nextWire(race, column, source);
    const at = now === null ? -1 : wires.indexOf(now);
    steering.picked = sure(wires[clamp(at + step, 0, wires.length - 1)]);
  }
}

/** Moves you towards the strand you steer to. */
export function changeLane(race: Race) {
  const { you, steering, view } = race;
  if (steering.aim !== null) {
    const edge = edgeOf(you.wire);
    const [, middle] = spotOn(race, you.column, you.wire, you.along, 0);
    const strand = Math.round((steering.aim - middle) / view.strand + edge);
    you.steeringTo = clamp(strand - edge, -edge, edge);
  }
  you.offMiddle += clamp(you.steeringTo - you.offMiddle, -TICK * 12, TICK * 12);
}
