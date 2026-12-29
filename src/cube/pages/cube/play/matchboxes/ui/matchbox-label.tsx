import { LABEL_LONG, type Patch } from '@/cube/shared/matchbox-label';
import { labelOf } from '@/cube/features/player';

import classes from './matchbox-label.module.scss';

const ink = (paint: number): string =>
  `#${paint.toString(16).padStart(6, '0')}`;

/** `patches` as one path, the label's own up being the drawing's. */
const outline = (patches: readonly Patch[]): string =>
  patches
    .map((patch) => {
      const spots = patch.map(([x, y]) => `${x.toFixed(3)} ${(-y).toFixed(3)}`);
      return `M${spots.join(' ')}Z`;
    })
    .join('');

type MatchboxLabelProps = {
  /** The room the matchbox was found in, which its label is rolled by. */
  foundIn: string;
};

/** The label of a matchbox, as it is on the box itself. */
export function MatchboxLabel({ foundIn }: MatchboxLabelProps) {
  const { paper, prints } = labelOf(foundIn);
  return (
    <svg
      viewBox={`${String(-LABEL_LONG)} -1 ${String(2 * LABEL_LONG)} 2`}
      className={classes['label']}
      aria-hidden
    >
      <rect
        x={-LABEL_LONG}
        y={-1}
        width={2 * LABEL_LONG}
        height={2}
        fill={ink(paper)}
      />
      {prints.map(({ paint, patches }, i) => (
        <path key={i} d={outline(patches)} fill={ink(paint)} />
      ))}
    </svg>
  );
}
