import { cx } from '@/kernel/shared/lib/class-names';

import classes from './cubon-look.module.scss';
import { TicketPicture, type WithCubon } from './ticket-picture';

/** A cubon, small, among what the player carries: faint where they have shared it. */
export const CubonLook = ({ cubon }: WithCubon) => (
  <TicketPicture
    {...{ cubon }}
    className={cx(
      classes['ticket'],
      cubon.isShared === true && classes['shared'],
    )}
  />
);
