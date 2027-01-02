import type { ReactNode } from 'react';

import type { COPY } from '../../../copy';
import type { WithDenials } from '../../../sale';
import { Capped, CardLine, keyed, type Pressable } from '../../prompts';
import type { Unclaimed } from './use-claim';

/**
 * What there is to say of the player's cubons: that they were `sent` so many, or
 * `offered` one by a link; that somebody has `taken` the one of ID `cubon`, or
 * has `redeemed` it since; or why they were `refused` one by a link, or the way
 * to one that was redeemed.
 */
export type CubonSaid =
  | { says: 'sent'; count: number }
  | { says: 'offered' }
  | { says: 'taken' | 'redeemed'; cubon: string }
  | { says: 'refused'; why: Unclaimed };

/** The words of a cubon, and why the world would not do what is asked of it. */
export type CubonWorded = WithDenials & { copy: (typeof COPY)['cubon'] };

/** What there is to say, and what its being pressed or read does. */
export type CubonTelling = Pressable & { said: CubonSaid };

/** A line about cubons over the walk, an offer, which only whoever signs in can take, up for the longest. */
export function CubonLine({
  said,
  copy,
  denials,
  onClick,
  onShown,
}: CubonWorded & CubonTelling) {
  // One line after another is a line of its own, up for as long.
  const key = ((): string => {
    if (said.says === 'refused') return said.why;
    return 'cubon' in said ? `${said.says} ${said.cubon}` : said.says;
  })();
  const plain = ((): string | null => {
    if (said.says === 'taken') return copy.taken;
    if (said.says !== 'refused') return null;
    return said.why === 'dead' ? copy.dead : denials[said.why];
  })();
  const pressed = ((): ReactNode => {
    if (said.says === 'offered')
      return keyed(copy.offered, { signIn: <Capped>{copy.signIn}</Capped> });
    if (said.says === 'redeemed')
      return keyed(copy.redeemed, { follow: <Capped>{copy.follow}</Capped> });
    if (said.says !== 'sent') return null;
    const { count } = said;
    return count > 1 ? keyed(copy.sentMany, { count }) : keyed(copy.sent);
  })();
  return (
    <CardLine
      key={key}
      {...{ onShown }}
      stock="cubon"
      isStaying={said.says === 'offered'}
    >
      {plain ?? (
        <button type="button" {...{ onClick }}>
          {pressed}
        </button>
      )}
    </CardLine>
  );
}
