import type { Labeled } from '@/kernel/shared/typings';

import { bounds } from '@/cube/shared/lettering';

import { CUBES_MARK } from '../lib/cubes-mark';
import { formatCubes } from '../lib/figures';
import classes from './cube.module.scss';

/** The pen's width, in em: the sign boards' nib. */
const NIB = 0.15;

const [left, bottom, right, top] = bounds(CUBES_MARK.lines);
const pad = NIB / 2;
const viewBox = [
  left - pad,
  -top - pad,
  right - left + NIB,
  top - bottom + NIB,
].join(' ');

/** Each stroke as SVG points, y flipped: SVG's runs down. */
const strokes = CUBES_MARK.lines.map((line) =>
  line.map(([x, y]) => `${String(x)},${String(-y)}`).join(' '),
);

/** `label` is the mark's spoken name, which a screen reader says in its place. */
type CubesProps = Labeled & { sum: number };

/**
 * The кубики mark in text, a cap height tall, inked in the text's colour: the
 * strokes the sign boards letter, as an SVG.
 */
function CubesMark({ label }: Labeled) {
  return (
    <>
      <svg className={classes['cubesMark']} {...{ viewBox }} aria-hidden>
        {strokes.map((points) => (
          <polyline
            key={points}
            {...{ points }}
            fill="none"
            stroke="currentColor"
            strokeWidth={NIB}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </svg>
      <span className={classes['unseen']}>{label} </span>
    </>
  );
}

/** `sum` кубики as text: the mark, then the number. */
export function Cubes({ sum, label }: CubesProps) {
  return (
    <>
      <CubesMark {...{ label }} />
      {formatCubes(sum)}
    </>
  );
}
