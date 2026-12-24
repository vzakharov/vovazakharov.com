import brain from '../config/brain.json';
import { NEURONS } from '../config/settings';
import { sure } from './chance';
import type { Wire } from './net';
import { endsAt } from './words';

/**
 * What the brain does on one run, which all the words before it decide. It is
 * the real net's own: `brain.json` holds it for every place in the word list
 * that another word follows, in the list's order, measured after every word of
 * the sentence had been taught (`research/spiking-race/code/paths.py`).
 */
export type Stretch = {
  /** How many spikes each neuron sends, by layer. Below zero they are black. */
  sends: number[][];
  /** The wires out of each layer but the last, and the ones there would be if nothing had been taught. */
  wiring: Wire[][];
  gone: Wire[][];
};

/** The most spikes a neuron is recorded with, and one more than the strands a wire can have. */
const MOST_SENT = 45;
const WIDTHS = 6;

const FIRST_SIGN = 35;
const BACKSLASH = 92;

/** The numbers a row is written in, one sign each, of all that JSON has no need to escape. */
const numbersIn = (row: string): number[] =>
  Array.from(row, (sign) => {
    const code = sure(sign.codePointAt(0));
    return code - FIRST_SIGN - (code > BACKSLASH ? 1 : 0);
  });

/** Which row a place has, counting only the places something follows. */
const rowOf = new Map(
  [...endsAt.keys()]
    .filter((place) => !sure(endsAt[place]))
    .map((place, row) => [place, row]),
);

/** `list` cut into pieces of `size`. */
const pieces = <T>(list: readonly T[], size: number): T[][] =>
  Array.from({ length: list.length / size }, (_, i) =>
    list.slice(i * size, (i + 1) * size),
  );

/** What the brain does on the run that starts from the word at `place`. */
export function brainAfter(place: number): Stretch {
  const row = sure(rowOf.get(place));
  const sends = numbersIn(sure(brain.sends[row])).map((n) => n - MOST_SENT);
  const wires = pieces(
    numbersIn(sure(brain.strands[row])).map((both, i) => ({
      source: Math.floor(i / NEURONS) % NEURONS,
      target: i % NEURONS,
      strands: Math.floor(both / WIDTHS),
      untaught: both % WIDTHS,
    })),
    NEURONS * NEURONS,
  );
  return {
    sends: pieces(sends, NEURONS),
    wiring: wires.map((gap) => gap.filter(({ strands }) => strands > 0)),
    gone: wires.map((gap) =>
      gap.filter(({ strands, untaught }) => strands === 0 && untaught > 0),
    ),
  };
}

export type Changes = { added: number; removed: number };

const sum = (list: readonly number[]): number =>
  list.reduce((all, one) => all + one, 0);

/** How many strands the race's lessons have added to a stretch, and how many they have taken away. */
export function changesOn({ wiring, gone }: Stretch): Changes {
  const grown = [...wiring, ...gone]
    .flat()
    .map(({ strands, untaught }) => strands - untaught);
  return {
    added: sum(grown.filter((by) => by > 0)),
    removed: -sum(grown.filter((by) => by < 0)),
  };
}
