import { fillSlots } from '@/kernel/shared/i18n';

import type { COPY } from '../../../copy';
import type { Refusal } from '../../../matches';
import type { WithDenials } from '../../../sale';
import { Capped, CardLine, type Pressable } from '../../prompts';
import type { Due } from '../lib/due';

/**
 * What there is to say of a creature of the player's: that it is `due` to be
 * seen; where its hours are, to whoever has just come to, having `met` it; or
 * why they were `refused` the way there.
 */
export type WakingSaid =
  | Due
  | { says: 'met'; creature: string }
  | { says: 'refused'; why: Refusal };

/** What there is to say, and what its being pressed or read does. */
export type WakingTelling = Pressable & { said: WakingSaid };

type WakingLineProps = WithDenials &
  WakingTelling & { copy: (typeof COPY)['waking'] };

/** Where the hours of `creature` are, by its card there. */
const timetableOf = (creature: string): string => `/cube/creatures#${creature}`;

/** A line over the walk about a creature of the player's. */
export function WakingLine({
  said,
  copy,
  denials,
  onClick,
  onShown,
}: WakingLineProps) {
  const isDue = said.says === 'stirring' || said.says === 'out';
  const line = ((): React.ReactNode => {
    if (said.says === 'refused') return denials[said.why];
    if (said.says === 'met') {
      // In a tab of its own, so that the walk goes on.
      return (
        <a href={timetableOf(said.creature)} target="_blank" rel="noreferrer">
          {fillSlots(copy.met, {
            timetable: <Capped>{copy.timetable}</Capped>,
          })}
        </a>
      );
    }
    return (
      <button type="button" {...{ onClick }}>
        {fillSlots(copy[said.says], { follow: <Capped>{copy.follow}</Capped> })}
      </button>
    );
  })();
  return (
    <CardLine
      // Waking up under the line that says it is about to, it is the one line still.
      key={isDue ? said.creature : said.says}
      stock="paper"
      isStaying={isDue}
      {...{ onShown }}
    >
      {line}
    </CardLine>
  );
}
