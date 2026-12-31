import type { Labeled } from '@/kernel/shared/typings';

import { cssHex } from '@/cube/shared/lib/colour';

import type { Spot } from '../../line';
import { figureOf, LOUDSPEAKER } from '../model/loudspeaker';

const EDGE = 1.15 * LOUDSPEAKER;

const pointsOf = (spots: readonly Spot[]): string =>
  spots.map((spot) => spot.join(',')).join(' ');

/** The loudspeaker of a bubble, on or crossed out, for a page rather than a room. */
export const Loudspeaker = ({
  isOn,
  label,
  className,
}: Labeled & { isOn: boolean; className: string | undefined }) => {
  const { body, lines, linesThick, paints } = figureOf(isOn);
  return (
    <svg
      {...{ className }}
      viewBox={[-EDGE, -EDGE, 2 * EDGE, 2 * EDGE].join(' ')}
      aria-label={label}
    >
      <circle r={LOUDSPEAKER} fill={cssHex(paints.disc)} />
      <g fill={cssHex(paints.body)}>
        {body.map((spots) => (
          <polygon key={pointsOf(spots)} points={pointsOf(spots)} />
        ))}
      </g>
      <g
        fill="none"
        stroke={cssHex(paints.lines)}
        strokeWidth={linesThick}
        strokeLinecap="round"
      >
        {lines.map((spots) => (
          <polyline key={pointsOf(spots)} points={pointsOf(spots)} />
        ))}
      </g>
    </svg>
  );
};
