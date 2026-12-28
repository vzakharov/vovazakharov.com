import { fillSlots } from '@/kernel/shared/i18n';

import { useTold } from '@/cube/widgets/session';

import classes from './sins.module.scss';

/** What a component that counts the player's sins says of them, `{sins}` their number. */
export type WithSins = { sins: string };

/** How many fires of the player's are still after them; nothing where none is. */
export function Sins({ sins: copy }: WithSins) {
  const { sins } = useTold();
  if (sins === 0) return null;
  return <p className={classes['sins']}>{fillSlots(copy, { sins })}</p>;
}
