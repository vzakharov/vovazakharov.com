import type { CSSProperties, Ref } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';
import { pick } from '@/kernel/shared/lib/collections';

import type { DrawnLine } from '../lib/strokes.ts';
import classes from './board-viewer.module.scss';

const ARROW = 'board-arrow';

function Line({ drawn }: Readonly<{ drawn: DrawnLine }>) {
  const { line, d, echo, label } = drawn;
  // The stylesheet multiplies every stroke width by it; the arrowhead, sized in
  // stroke widths, follows.
  const style: (CSSProperties & Record<'--weight', number>) | undefined =
    line.weight === undefined ? undefined : { '--weight': line.weight };
  const isDashed = line.dashed === true;
  return (
    <g
      className={cx(classes['line'], line.fresh === true && classes['fresh'])}
      {...{ style }}
    >
      <path
        d={echo}
        className={cx(
          classes['stroke'],
          classes['echo'],
          isDashed && classes['dashed'],
        )}
      />
      <path
        {...{ d }}
        className={cx(classes['stroke'], isDashed && classes['dashed'])}
        markerEnd={`url(#${ARROW})`}
      />
      {label !== undefined && (
        <text
          className={classes['label']}
          {...pick(label, 'x', 'y', 'transform')}
        >
          {label.text}
        </text>
      )}
    </g>
  );
}

/** The lines between the cards, over them. */
export function Lines({
  lines,
  ref,
}: Readonly<{ lines: readonly DrawnLine[]; ref: Ref<SVGSVGElement> }>) {
  return (
    <svg ref={ref} className={classes['lines']} aria-hidden="true">
      <defs>
        {/* An open, hand-drawn chevron, sized in stroke widths so it follows the line's weight. */}
        <marker
          id={ARROW}
          viewBox="0 0 12 12"
          refX="10"
          refY="6"
          markerWidth="4.5"
          markerHeight="4.5"
          orient="auto-start-reverse"
        >
          <path d="M1.5,1 L10.5,6 L2,11" className={classes['arrowhead']} />
        </marker>
      </defs>
      {lines.map((drawn) => (
        <Line key={drawn.line.id} {...{ drawn }} />
      ))}
    </svg>
  );
}
