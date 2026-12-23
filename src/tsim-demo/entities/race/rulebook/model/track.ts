import { clamp01, lerp, smooth } from '@/scene/shared/lib/ease';
import type { Point } from '@/scene/shared/lib/plane';

import { pathHash } from '@/dice/shared/roll';

import { COLUMNS, LAYERS, SHUT_AT } from '../config/settings';
import { most, sure } from './chance';
import { lay, type Neuron, type Wire } from './net';
import type { Gate, Moving, Race, Rider } from './race-state';
import { BRAIN } from './rolls';
import { type Exit, exitsAfter, FIRST_WORD } from './words';

/** The layer a column is, from 1, or 0 for a column of words. */
export const layerOf = (column: number): number => column % COLUMNS;

/** Which word's run a column is part of, from 0. */
export const runOf = (column: number): number => Math.floor(column / COLUMNS);

/** How far across its run a racer is, 0 to 1. */
export const shareOfRun = ({ column, along }: Rider): number =>
  (layerOf(column) + along) / COLUMNS;

/** Whether a racer is waiting at neuron `i` of `column`. */
export const waitsAt = (
  { waited, column: from, wire }: Rider,
  column: number,
  i: number,
): boolean => waited > 0 && from + 1 === column && wire.target === i;

const LIKELIEST_STRANDS = 5;

export const START: readonly Gate[] = [
  {
    x: 0,
    y: 0.45,
    word: ' me',
    chance: 100,
    place: FIRST_WORD,
    strands: LIKELIEST_STRANDS,
  },
];

/** A fixed place for each word, so that where it stands on the track says nothing about how likely it is. */
const scatter = pathHash(BRAIN);

/** The words after `place` as gates, the likelier the wider. */
export function gatesAfter(place: number): Gate[] {
  const exits = exitsAfter(place).toSorted(
    (a, b) => scatter(`gates/${a.word}`) - scatter(`gates/${b.word}`),
  );
  const likeliest = Math.max(...exits.map((exit) => exit.chance));
  return exits.map((exit: Exit, i) => ({
    ...exit,
    x: 0,
    y: (i + 0.5) / exits.length,
    strands:
      1 +
      Math.round((LIKELIEST_STRANDS - 1) * Math.sqrt(exit.chance / likeliest)),
  }));
}

const gatesAt = (race: Race, column: number): readonly Gate[] =>
  column === 0 ? START : (race.words[runOf(column) - 1]?.gates ?? []);

/** What stands in a column: neurons or words. Nothing yet, where the word before it isn't known. */
export function standing(race: Race, column: number): readonly Point[] {
  const layer = layerOf(column);
  return layer === 0 ? gatesAt(race, column) : sure(race.net.layers[layer - 1]);
}

/** The places in `list`, the nearest to the height `y` first. */
const nearest = (list: readonly Point[], y: number): number[] =>
  list
    .map((placed, i) => ({ i, off: Math.abs(placed.y - y) }))
    .toSorted((a, b) => a.off - b.off)
    .map(({ i }) => i);

/** The last layer's wires: each word hears from the neuron nearest to it, and the likeliest from all of them. */
function wiresIntoWords(from: readonly Point[], gates: readonly Gate[]) {
  const wires: Wire[] = [];
  const likeliest = gates.findIndex((g) => g.strands === LIKELIEST_STRANDS);
  const best = sure(gates[likeliest]);
  for (const [i, neuron] of from.entries()) {
    const near = sure(nearest(gates, neuron.y)[0]);
    lay(wires, i, near, sure(gates[near]).strands);
    const far = Math.abs(best.y - neuron.y) > 0.4;
    lay(wires, i, likeliest, far ? 3 : best.strands);
  }
  for (const [i, gate] of gates.entries()) {
    lay(wires, sure(nearest(from, gate.y)[0]), i, gate.strands);
  }
  return wires;
}

/** The wires out of the words: up to four each, and at least one into every neuron. */
function wiresOutOfWords(gates: readonly Point[], into: readonly Point[]) {
  const wires = gates.flatMap((gate, source) =>
    nearest(into, gate.y)
      .slice(0, 4)
      .map((target, i) => ({ source, target, strands: i < 2 ? 2 : 1 })),
  );
  for (const [target, neuron] of into.entries()) {
    if (!wires.some((w) => w.target === target)) {
      const source = sure(nearest(gates, neuron.y)[0]);
      wires.push({ source, target, strands: 1 });
    }
  }
  return wires;
}

/** The wires from `column` to the next one. */
export function wiresFrom(race: Race, column: number): readonly Wire[] {
  const layer = layerOf(column);
  if (layer > 0 && layer < LAYERS) return sure(race.net.wiring[layer - 1]);
  const known = race.wordWires.get(column);
  if (known) return known;
  const from = standing(race, column);
  if (layer === 0) {
    if (from.length === 0) return [];
    const wires = wiresOutOfWords(from, standing(race, column + 1));
    race.wordWires.set(column, wires);
    return wires;
  }
  const gates = gatesAt(race, column + 1);
  if (gates.length === 0) return [];
  const wires = wiresIntoWords(from, gates);
  race.wordWires.set(column, wires);
  return wires;
}

export const leaving = (race: Race, column: number, source: number): Wire[] =>
  wiresFrom(race, column).filter((wire) => wire.source === source);

/** The neuron at a place, or null where a word stands. */
export const neuronAt = (
  race: Race,
  column: number,
  i: number,
): Neuron | null => {
  const layer = layerOf(column);
  return layer === 0 ? null : sure(race.net.layers[layer - 1]?.[i]);
};

const wornAt = (race: Race, column: number, i: number): number =>
  neuronAt(race, column, i)?.worn ?? 1;

/** Whether a neuron lets no racer in. Spikes reach it all the same. */
export const isShut = (race: Race, column: number, i: number): boolean =>
  wornAt(race, column, i) >= SHUT_AT;

/**
 * The wires a racer may take from a neuron or a word: those that end at an open
 * neuron. Where every one ends at a shut neuron, the least worn stays open, so
 * no one is ever stuck.
 */
export function waysFrom(race: Race, column: number, source: number): Wire[] {
  const wires = leaving(race, column, source);
  const open = wires.filter(({ target }) => !isShut(race, column + 1, target));
  if (open.length > 0 || wires.length === 0) return open;
  return [most(wires, ({ target }) => -wornAt(race, column + 1, target))];
}

export const thickest = (wires: readonly Wire[]): Wire =>
  most(wires, ({ strands }) => strands);

export const across = ({ view }: Race, column: number, { x }: Point): number =>
  (column + x) * view.layer;

export const down = ({ view }: Race, { y }: Point): number =>
  view.trackTop + y * view.trackDown;

/** The strands of a wire meet at both its ends. */
const spread = (along: number): number =>
  smooth(clamp01(Math.min(along / 0.4, (1 - along) / 0.4)));

/** The pixel at `along` a wire, `offset` strands off its middle. */
export function spotOn(
  race: Race,
  column: number,
  wire: Wire,
  along: number,
  offset: number,
): [number, number] {
  const a = sure(standing(race, column)[wire.source]);
  const b = sure(standing(race, column + 1)[wire.target]);
  return [
    lerp(across(race, column, a), across(race, column + 1, b), along),
    lerp(down(race, a), down(race, b), smooth(along)) +
      offset * race.view.strand * spread(along),
  ];
}

/** How far along its wire something is by now, some way into the next tick. */
export const alongNow = ({ owed }: Race, { along, speed }: Moving): number =>
  clamp01(along + speed * owed);

/** The pixel a racer is at, `along` its wire. */
export function spotOfRider(
  race: Race,
  { column, wire, offMiddle, slide }: Rider,
  along: number,
): [number, number] {
  const [x, y] = spotOn(race, column, wire, along, offMiddle);
  return [x, y + slide];
}
