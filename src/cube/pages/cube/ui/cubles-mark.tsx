import type { Labeled, Openable } from '@/kernel/shared/typings';

import { bounds } from '@/cube/shared/lettering';

import { CUBLES_MARK } from '../lib/cubles-mark';
import { formatCubles } from '../lib/figures';
import { BOARD_NIB } from './board-canvas';
import classes from './cube.module.scss';

const [left, bottom, right, top] = bounds(CUBLES_MARK.lines);
const pad = BOARD_NIB / 2;
const viewBox = [
  left - pad,
  -top - pad,
  right - left + BOARD_NIB,
  top - bottom + BOARD_NIB,
].join(' ');

/** Each stroke as SVG points, y flipped: SVG's runs down. */
const strokes = CUBLES_MARK.lines.map((line) =>
  line.map(([x, y]) => `${String(x)},${String(-y)}`).join(' '),
);

/** `label` is the mark's spoken name, which a screen reader says in its place. */
type CublesProps = Labeled & { sum: number };

/**
 * The cubles mark in text, a cap height tall, inked in the text's colour: the
 * strokes the sign boards letter, as an SVG.
 */
export function CublesMark({ label }: Labeled) {
  return (
    <>
      <svg className={classes['cublesMark']} {...{ viewBox }} aria-hidden>
        {strokes.map((points) => (
          <polyline
            key={points}
            {...{ points }}
            fill="none"
            stroke="currentColor"
            strokeWidth={BOARD_NIB}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </svg>
      <span className={classes['unseen']}>{label} </span>
    </>
  );
}

/** `sum` cubles as text: the mark, then the number, on one line. */
export function Cubles({ sum, label }: CublesProps) {
  return (
    <span className={classes['cubles']}>
      <CublesMark {...{ label }} />
      {formatCubles(sum)}
    </span>
  );
}

/** What a component that shows a sum calls cubles. */
export type WithCubles = { cubles: string };

/** A dialog that shows sums. */
export type CublesDialog = Openable & WithCubles;
