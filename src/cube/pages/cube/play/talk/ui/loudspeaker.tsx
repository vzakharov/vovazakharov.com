import type { Labeled } from '@/kernel/shared/typings';

import { figureOf, LOUDSPEAKER, type Spot } from '@/cube/features/talk';

import classes from './talk.module.scss';

const EDGE = 1.15 * LOUDSPEAKER;

const pointsOf = (spots: readonly Spot[]): string =>
  spots.map((spot) => spot.join(',')).join(' ');

const colourOf = (paint: number): string =>
  `#${paint.toString(16).padStart(6, '0')}`;

/** The loudspeaker of a bubble, on or crossed out, on the page. */
export const Loudspeaker = ({ isOn, label }: Labeled & { isOn: boolean }) => {
  const { body, lines, thick, paints } = figureOf(isOn);
  return (
    <svg
      className={classes['loudspeaker']}
      viewBox={[-EDGE, -EDGE, 2 * EDGE, 2 * EDGE].join(' ')}
      aria-label={label}
    >
      <circle r={LOUDSPEAKER} fill={colourOf(paints.disc)} />
      <g fill={colourOf(paints.body)}>
        {body.map((spots) => (
          <polygon key={pointsOf(spots)} points={pointsOf(spots)} />
        ))}
      </g>
      <g
        fill="none"
        stroke={colourOf(paints.lines)}
        strokeWidth={thick}
        strokeLinecap="round"
      >
        {lines.map((spots) => (
          <polyline key={pointsOf(spots)} points={pointsOf(spots)} />
        ))}
      </g>
    </svg>
  );
};
