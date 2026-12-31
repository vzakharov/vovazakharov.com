import type { ComponentProps, Ref } from 'react';

import type { Labeled } from '@/kernel/shared/typings';

import { cssHex } from '@/cube/shared/lib/colour';
import { figureOf, LOUDSPEAKER, type Spot } from '@/cube/features/talk';

import classes from './talk.module.scss';

const EDGE = 1.15 * LOUDSPEAKER;

const pointsOf = (spots: readonly Spot[]): string =>
  spots.map((spot) => spot.join(',')).join(' ');

/** The loudspeaker of a bubble, on or crossed out, on the page. */
const Loudspeaker = ({ isOn, label }: Labeled & { isOn: boolean }) => {
  const { body, lines, linesThick, paints } = figureOf(isOn);
  return (
    <svg
      className={classes['loudspeaker']}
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

/** What shows the player their microphone. */
export type MicShown = Labeled & {
  /** Whether it is open. */
  isOpen: boolean;
};

type OwnLineProps = MicShown & {
  ref: Ref<HTMLCanvasElement>;
  /** Whether anybody hears the player, and the words for that. */
  heard: ComponentProps<typeof Loudspeaker>;
};

/**
 * What the player says, in signs, as those near them see it: written at the
 * right by a pen that shows while the microphone is open, beside a loudspeaker
 * that is on while anybody hears it.
 */
export const OwnLine = ({ ref, label, isOpen, heard }: OwnLineProps) => (
  <div className={classes['line']}>
    <canvas ref={ref} aria-label={label} />
    {isOpen && (
      <>
        <span className={classes['pen']} aria-hidden />
        <Loudspeaker {...heard} />
      </>
    )}
  </div>
);
