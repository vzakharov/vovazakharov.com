import type { ReactNode } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';
import type { Clickable } from '@/kernel/shared/typings';

import { GoogleMark } from '@/cube/widgets/account-window';

import type { COPY } from '../../../copy';
import type { WithDenials } from '../../../sale';
import { keyed, type WithOnShown } from '../../prompts';
import classes from './cubon-line.module.scss';
import type { Unclaimed } from './use-claim';

/** What there is to say of the player's cubons: that they were `sent` so many, or `offered` one by a link, that somebody has `taken` one, or why a link got them none. */
export type CubonSaid =
  | { says: 'sent'; count: number }
  | { says: 'offered' | 'taken' }
  | { says: 'unclaimed'; why: Unclaimed };

/** The words of a cubon, and why the world would not do what is asked of it. */
export type CubonWorded = WithDenials & { copy: (typeof COPY)['cubon'] };

/** What there is to say, and what its being pressed or read does. */
export type CubonTelling = Clickable & WithOnShown & { said: CubonSaid };

/**
 * A line about cubons over the walk, on a card of its own, which goes by itself.
 * One that leads somewhere is pressed, or its key is, and an offer, which only
 * whoever signs in can take, is up for long enough to think about.
 */
export function CubonLine({
  said,
  copy,
  denials,
  onClick,
  onShown,
}: CubonWorded & CubonTelling) {
  const line = cx(
    classes['line'],
    classes[said.says === 'offered' ? 'staying' : 'passing'],
  );
  const passing = ((): string | null => {
    if (said.says === 'taken') return copy.taken;
    if (said.says !== 'unclaimed') return null;
    return said.why === 'dead' ? copy.dead : denials[said.why];
  })();
  if (passing !== null) {
    return (
      <output key={passing} className={line} onAnimationEnd={onShown}>
        {passing}
      </output>
    );
  }
  const pressed = ((): ReactNode => {
    if (said.says !== 'sent')
      return keyed(copy.offered, { google: <GoogleMark /> });
    const { count } = said;
    return count > 1 ? keyed(copy.sentMany, { count }) : keyed(copy.sent);
  })();
  return (
    <output key={said.says} className={line} onAnimationEnd={onShown}>
      <button type="button" {...{ onClick }}>
        {pressed}
      </button>
    </output>
  );
}
