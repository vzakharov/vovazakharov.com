/** What stands in a carriage in the way of who walks about it, as its kinds have it. */
import type { Solid } from './fitted';
import { DOORS_AT, END_AT, LEFT_RIGHT, SIDE_AT, WALL_THICK } from './frame';

type Spans = ReadonlyArray<readonly [from: number, to: number]>;

/** Where seats along the sides of a half go, `way` clear of the middle of its doors: on past them only where it has no cab. */
export const seatSpans = (way: number, hasCab: boolean): Spans => [
  [0, DOORS_AT - way],
  ...(hasCab ? [] : [[DOORS_AT + way, END_AT - 0.1] as const]),
];

/** Seats along both sides, each as far in as `inward` of the middle. */
export const seatsAlong = (spans: Spans, inward: number): Solid[] =>
  LEFT_RIGHT.flatMap((side) =>
    spans.map(
      ([from, to]): Solid => [
        [from, side * inward],
        [to, side * SIDE_AT],
      ],
    ),
  );

/** A wall from side to side. */
export const partitionAt = (at: number): Solid => [
  [at, -SIDE_AT],
  [at + WALL_THICK, SIDE_AT],
];

/** What is `wide` each way about a place. */
export const blockAbout = (x: number, z: number, wide: number): Solid => [
  [x - wide, z - wide],
  [x + wide, z + wide],
];
