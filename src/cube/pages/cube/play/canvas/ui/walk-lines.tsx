import type { WithDenials } from '../../../sale';
import { type Hung, HungLines } from '../../lines';
import { CubonLine } from '../../ticket';
import type { useWindows, WithPaused } from '../../windows';
import type { WithHints } from './hints-worded';

type WalkLinesProps = Hung &
  WithDenials &
  WithPaused &
  WithHints & { windows: ReturnType<typeof useWindows> };

/** The lines over the walk, each while what the player has open leaves it room to be read. */
export function WalkLines({
  windows: { isUncovered, isBare, cubons },
  hints,
  paused,
  denials,
  isRead,
  ...hung
}: WalkLinesProps) {
  return (
    <HungLines {...hung} {...{ isRead }} isTaxRead={isRead && isUncovered}>
      {isBare && !paused && cubons.line !== null && (
        <CubonLine {...cubons.line} {...{ denials }} copy={hints.cubon} />
      )}
    </HungLines>
  );
}
