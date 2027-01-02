import type { WithDenials } from '../../../sale';
import { type Hung, HungLines } from '../../lines';
import { CubonLine } from '../../ticket';
import { WakingLine, type WakingTelling } from '../../waking';
import type { useWindows, WithPaused } from '../../windows';
import type { WithHints } from './hints-worded';

export type WithWoken = {
  /** What there is to say of a creature of the player's, null for nothing. */
  woken: WakingTelling | null;
};

type WalkLinesProps = Hung &
  WithDenials &
  WithPaused &
  WithWoken &
  WithHints & { windows: ReturnType<typeof useWindows> };

/** The lines over the walk, each while what the player has open leaves it room to be read, and one card at a time. */
export function WalkLines({
  windows: { isUncovered, isBare, cubons },
  woken,
  hints,
  paused,
  denials,
  isRead,
  ...hung
}: WalkLinesProps) {
  const isClear = isBare && !paused;
  return (
    <HungLines {...hung} {...{ isRead }} isTaxRead={isRead && isUncovered}>
      {isClear && cubons.line !== null && (
        <CubonLine {...cubons.line} {...{ denials }} copy={hints.cubon} />
      )}
      {isClear && isRead && cubons.line === null && woken !== null && (
        <WakingLine {...woken} {...{ denials }} copy={hints.waking} />
      )}
    </HungLines>
  );
}
