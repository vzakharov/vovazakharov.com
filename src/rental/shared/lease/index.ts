/**
 * A machine rented for half an hour: the label it is known by at Vast, when it
 * ends, and its removal. Finding and ordering one is `scripts/lib/vast.ts`'s.
 */

export {
  isLabel,
  labelAsked,
  type LauncherEnv,
  leasePath,
  leaseSchema,
  released,
  RENTAL_MS,
  rentalSchema,
  type Renter,
  RENTERS,
  withDeadlineSchema,
} from './rental';
