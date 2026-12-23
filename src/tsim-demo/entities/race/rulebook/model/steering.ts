import type { WithColumn, WithSource } from '@/kernel/shared/typings';

import { clamp } from '@/scene/shared/lib/ease';

import { TICK } from '../config/settings';
import { most, sure } from './chance';
import { edgeOf, type Wire } from './net';
import type { Race } from './race-state';
import { down, spotOn, standing, thickest, waysFrom } from './track';

const heightOfEnd = (race: Race, column: number, wire: Wire): number =>
  down(race, sure(standing(race, column + 1)[wire.target]));

/** The wires you may take out of a neuron, the one that ends highest first. */
const fan = (race: Race, column: number, source: number): Wire[] =>
  waysFrom(race, column, source).toSorted(
    (a, b) => heightOfEnd(race, column, a) - heightOfEnd(race, column, b),
  );

/**
 * The wire you will leave a neuron by: the one picked with the keys, else the
 * last one up or down while a key is held, else the one that ends nearest to
 * the pointer, else the thickest.
 */
export function nextWire(
  race: Race,
  column: number,
  source: number,
): Wire | null {
  const { steering } = race;
  const wires = fan(race, column, source);
  if (wires.length === 0) return null;
  if (steering.picked && wires.includes(steering.picked))
    return steering.picked;
  if (steering.held !== 0) return sure(wires.at(steering.held < 0 ? 0 : -1));
  const { aim } = steering;
  if (aim === null) return thickest(wires);
  return most(
    wires,
    (wire) => -Math.abs(heightOfEnd(race, column, wire) - aim),
  );
}

/** A place where a wire is chosen: a column, and which neuron or word of it. */
type Choice = WithColumn & WithSource;

/** The neuron you will next choose a wire at: the one your wire ends at. */
export const choiceAhead = ({ you }: Race): Choice => ({
  column: you.column + 1,
  source: you.wire.target,
});

export function wireAhead(race: Race): Wire | null {
  const { column, source } = choiceAhead(race);
  return nextWire(race, column, source);
}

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
