import classes from './cubon-look.module.scss';
import { TicketPicture, type WithCubon } from './ticket-picture';

/** A cubon, small, among what the player carries. */
export const CubonLook = ({ cubon }: WithCubon) => (
  <TicketPicture {...{ cubon }} className={classes['ticket'] ?? ''} />
);
