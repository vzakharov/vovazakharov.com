/**
 * A line and the trains on it: all there is to tell where they are and what
 * they look like, as plain data, for whoever lays it is not who reads it.
 */
import { mulberry32 } from '@/kernel/shared/lib/mulberry32';

import type { WithBent } from '../../floor';
import {
  type ByEnd,
  isSameSpot,
  laying,
  legBy,
  lineNumbered,
  type LineToldOf,
  type Run,
  type SideDice,
  stretchBetween,
  type Timetable,
  timetableOf,
  type Towns,
  type Tracks,
  type Trains,
  type WholeLine,
  wholeLine,
} from '../../line';
import { kindBy, type TrainKind, TRAINS } from './kinds';

/** What a line's trains are like, both alike. */
export type TrainLook = {
  kind: TrainKind;
  carriages: number;
  /** How worn it is, from 0 to 1. */
  worn: number;
  /** What the rest of its looks are rolled by. */
  looksBy: number;
};

export type Service = Trains & { line: Run; look: TrainLook };

/** What lines are laid from. */
export type Lines = WithBent & { towns: Towns; laid: Tracks };

export function lookOf(
  { bent }: WithBent,
  { number, met }: LineToldOf,
): TrainLook {
  const { kind: die, look: word } = bent.train.at({ line: number });
  const random = mulberry32(word);
  const kind = kindBy(met, die);
  const [fewest, most] = TRAINS[kind].carriages;
  const carriages = fewest + Math.floor(random() * (most - fewest + 1));
  return { kind, carriages, worn: random(), looksBy: word };
}

/** The dice by which trains take their tracks at an end. */
export const sidingDice =
  ({ bent }: WithBent): SideDice =>
  (line, end, nth) =>
    bent.siding.at({ line, end, nth }) % 2 === 0 ? 1 : -1;

/** A line, and by which of its ends it is at a Central. */
type Ending = ByEnd & { line: WholeLine };

/** The line that ends where `line` does at its first end or its last, at the same platforms; null where none does. */
function besideBy(
  { towns }: Lines,
  { past, beyond }: WholeLine,
  end: 0 | 1,
): Ending | null {
  const [at, next] = [end === 0 ? past[0] : past.at(-1), beyond[end]];
  if (next === null || at === undefined) return null;
  const leg = legBy(towns, ...stretchBetween(at, next));
  if (leg === null) throw new Error('No line where a track goes on');
  const line = wholeLine(towns, leg);
  const [first, second] = line.past;
  const isFirst =
    first !== undefined &&
    second !== undefined &&
    isSameSpot(first, at) &&
    isSameSpot(second, next);
  return { line, end: isFirst ? 0 : 1 };
}

/** Lays the line of that number and those it shares a Central with, a stretch at a time; null where no line has it. */
export function* servicing(
  lines: Lines,
  number: number,
): Generator<undefined, Service | null> {
  const { towns, laid, bent } = lines;
  const line = lineNumbered(towns, number);
  if (line === null) return null;
  const tableOf = (run: Run): Timetable => {
    const { there, back } = bent.train.at({ line: run.number });
    const { kind } = lookOf(lines, run);
    return timetableOf(run, TRAINS[kind], [there, back]);
  };
  const run = yield* laying(laid, line);
  const beside: [Trains['beside'][0], Trains['beside'][1]] = [null, null];
  for (const end of [0, 1] as const) {
    const other = besideBy(lines, line, end);
    if (other === null) continue;
    const { line: theirs, end: theirEnd } = other;
    const table = tableOf(yield* laying(laid, theirs));
    beside[end] = { table, end: theirEnd };
  }
  return { line: run, look: lookOf(lines, run), table: tableOf(run), beside };
}
